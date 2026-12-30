"""Original 4Peace loopback-only synthetic API prototype; no external execution."""
from __future__ import annotations
import hashlib
import hmac
import json
import re
import secrets
import threading
import time
from collections import deque
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, HTTPServer

MAX_BODY = 4096
RATE = 24
WINDOW = 60
LEASE = 30
MAX_JOBS = 16
MAX_REQUESTS = 128
MAX_AUDIT = 512
# Fictional fixture registry only. In production, independently verify nonprofit eligibility.
ELIGIBLE = {"charity-a": frozenset({"worker-a", "worker-a2", "reader-a"}),
            "charity-b": frozenset({"worker-b"})}
# Explicit steward-reviewed synthetic eligibility, purpose and project fixtures.
# Deny all other organizations, commercial/personal purposes and unknown projects.
APPROVED = {"charity-a": {"verified_nonprofit": True, "project_id": "SYNTHETIC-LEARNING",
                          "purpose": "PUBLIC_BENEFIT"},
            "charity-b": {"verified_nonprofit": True, "project_id": "SYNTHETIC-LEARNING",
                          "purpose": "PUBLIC_BENEFIT"},
            "unverified-charity": {"verified_nonprofit": False},
            "commercial-example": {"verified_nonprofit": False}}
WORKER_SCOPES = frozenset({"submit", "claim", "complete", "read"})
ID = {"context_id": re.compile(r"CTX-[0-9]{4}\Z"),
      "job_id": re.compile(r"JOB-[0-9]{4}\Z"),
      "request_id": re.compile(r"REQ-[0-9]{4}\Z")}
TOKEN_PATTERN = re.compile(r"[A-Za-z0-9_-]{43}\Z")

class ApiError(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code

def require(condition, status=400, code="INVALID_INPUT"):
    if not condition:
        raise ApiError(status, code)

def exact(obj, keys):
    require(type(obj) is dict and set(obj) == set(keys))

def integer(v, lo, hi):
    return type(v) is int and lo <= v <= hi

def canonical(obj):
    return json.dumps(obj, sort_keys=True, ensure_ascii=True, separators=(",", ":")).encode()

def unique_pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON key")
        result[key] = value
    return result

def parse_json(body):
    try:
        v = json.loads(body.decode("utf-8"), object_pairs_hook=unique_pairs,
                       parse_constant=lambda _: (_ for _ in ()).throw(ValueError("nonfinite")))
    except (UnicodeError, ValueError, RecursionError):
        raise ApiError(400, "INVALID_JSON") from None
    require(type(v) is dict, 400, "INVALID_JSON")
    return v

@dataclass(frozen=True)
class Credential:
    identifier: str
    tenant: str
    alias: str
    project_id: str
    scopes: frozenset
    expires: float

class State:
    """One in-memory journal, no persistence or claim of cross-process durability."""
    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.lock = threading.RLock()
        self.pepper = secrets.token_bytes(32)
        self.credentials = {}
        self.by_id = {}
        self.revoked = set()
        self.active_alias = {}
        self.rates = {}
        self.global_rate = deque()
        self.jobs = {}
        self.job_context = {}
        self.requests = {}
        self.audit = deque(maxlen=MAX_AUDIT)
        self.seq = 0
        self.stopped = False

    def _digest(self, token):
        return hmac.new(self.pepper, token.encode("ascii"), hashlib.sha256).digest()

    def provision(self, tenant, alias, project_id, scopes, ttl):
        token = secrets.token_urlsafe(32)
        identity = "CRED-" + secrets.token_hex(8)
        cred = Credential(identity, tenant, alias, project_id, frozenset(scopes), self.clock() + ttl)
        self.credentials[self._digest(token)] = cred
        self.by_id[identity] = cred
        self.active_alias[(tenant, alias)] = identity
        return cred, token

    def bootstrap(self):
        with self.lock:
            require(not self.by_id, 409, "BOOTSTRAP_ONCE")
            _, token = self.provision("steward", "synthetic-steward", "STEWARD", {"admin"}, 3600)
            return token

    def event(self, action, status, cred=None, job=None):
        self.seq += 1
        # Fixed route names and codes only; no request body, tokens, headers or secrets.
        self.audit.append({"sequence": self.seq, "action": action, "code": status,
                           "tenant": cred.tenant if cred else None,
                           "actor": cred.alias if cred else None,
                           "project_id": cred.project_id if cred else None,
                           "job_id": job if job and ID["job_id"].fullmatch(job) else None})

    def _rate(self, bucket, cap):
        now = self.clock()
        while bucket and bucket[0] <= now - WINDOW:
            bucket.popleft()
        require(len(bucket) < cap, 429, "RATE_LIMIT")
        bucket.append(now)

    def identify(self, token):
        require(isinstance(token, str) and bool(TOKEN_PATTERN.fullmatch(token)),
                401, "UNAUTHORIZED")
        cred = self.credentials.get(self._digest(token))
        require(cred is not None, 401, "UNAUTHORIZED")
        require(cred.identifier not in self.revoked and self.clock() < cred.expires,
                401, "UNAUTHORIZED")
        return cred

    def authorize(self, token):
        cred = self.identify(token)
        self._rate(self.rates.setdefault(cred.identifier, deque()), RATE)
        return cred

    def _emergency(self, action, cred, body):
        """Validated steward only. Finite monotone state changes, no external work.
        Transition audit once; exact safe repeats return the same receipt without
        consuming normal budget or growing audit records.
        """
        require("admin" in cred.scopes and cred.tenant == "steward" and
                cred.project_id == "STEWARD", 403, "SCOPE_DENIED")
        if action == "stop":
            exact(body, ())
            changed = not self.stopped
            self.stopped = True
            data = {"stopped": True}
        else:
            require(action == "revoke", 404, "ROUTE_NOT_FOUND")
            exact(body, ("credential_id",))
            ident = body["credential_id"]
            require(type(ident) is str and ident in self.by_id, 404, "NOT_FOUND")
            require("admin" not in self.by_id[ident].scopes, 403, "ADMIN_REVOKE_DENIED")
            changed = ident not in self.revoked
            self.revoked.add(ident)
            data = {"revoked": True}
        if changed:
            self.event(action, "OK", cred)
        return 200, data

    def _tenant(self, c, body):
        require(type(body.get("tenant")) is str and body["tenant"] in ELIGIBLE)
        require(body["tenant"] == c.tenant, 403, "TENANT_DENIED")
        approval = APPROVED.get(c.tenant, {})
        require(approval.get("verified_nonprofit") is True and
                body.get("project_id") == c.project_id == approval.get("project_id") and
                body.get("purpose") == approval.get("purpose") == "PUBLIC_BENEFIT",
                403, "PROJECT_OR_PURPOSE_DENIED")
        return body["tenant"]

    def _job_key(self, tenant, body):
        for field in ("context_id", "job_id"):
            require(type(body.get(field)) is str and bool(ID[field].fullmatch(body[field])))
        return tenant, body["context_id"], body["job_id"]

    def _request(self, c, action, body):
        request = body.get("request_id")
        require(type(request) is str and bool(ID["request_id"].fullmatch(request)))
        key = (c.tenant, c.identifier, action, request)
        digest = hashlib.sha256(canonical(body)).hexdigest()
        prior = self.requests.get(key)
        if prior:
            require(prior["digest"] == digest, 409, "IDEMPOTENCY_MISMATCH")
            return key, digest, prior
        require(sum(1 for k in self.requests if k[0] == c.tenant) < MAX_REQUESTS,
                429, "REQUEST_CAP")
        return key, digest, None

    def _save_request(self, key, digest, code, response, jobkey, fence=None):
        # Store immutable canonical bytes, not caller-mutable dictionaries.
        self.requests[key] = {"digest": digest, "status": code,
                              "response": canonical(response), "jobkey": jobkey, "fence": fence}

    def _state_of(self, j):
        return "LEASE_EXPIRED" if j["state"] == "CLAIMED" and self.clock() >= j["lease_to"] else j["state"]

    def _public(self, j):
        return {"state": self._state_of(j), "context_id": j["context_id"], "job_id": j["job_id"],
                "fence": j["fence"]}

    def _replay(self, prior, action, c):
        j = self.jobs.get(prior["jobkey"])
        require(j is not None, 409, "STALE_REPLAY")
        if action == "claim":
            require(self._state_of(j) == "CLAIMED" and j["fence"] == prior["fence"]
                    and j["claim_credential"] == c.identifier, 409, "STALE_REPLAY")
        if action == "submit":
            # Return current state: never resurrect READY in a stale response.
            return 200, self._public(j) | {"replay": True}
        if action == "complete":
            require(j["state"] == "COMPLETE" and j["fence"] == prior["fence"],
                    409, "STALE_REPLAY")
        return prior["status"], json.loads(prior["response"]) | {"replay": True}

    def execute(self, route, token, body_bytes):
        cred = None
        action = ROUTES.get(route, "unknown")
        jobid = None
        with self.lock:
            # Emergency control plane: only the two exact routes, a live identified
            # steward, and a valid typed body can bypass exhausted normal budgets.
            # Invalid/unauthenticated/expired/wrong-scope/malformed requests fall
            # through ordinary rate accounting and denial; never change state.
            if action in ("stop", "revoke"):
                try:
                    emergency_cred = self.identify(token)
                    require("admin" in emergency_cred.scopes and
                            emergency_cred.tenant == "steward" and
                            emergency_cred.project_id == "STEWARD", 403, "SCOPE_DENIED")
                    emergency_body = parse_json(body_bytes)
                    return self._emergency(action, emergency_cred, emergency_body)
                except ApiError:
                    pass
            try:
                self._rate(self.global_rate, 256)
                require(action != "unknown", 404, "ROUTE_NOT_FOUND")
                cred = self.authorize(token)
                body = parse_json(body_bytes)
                if action in ("provision", "revoke", "stop", "audit"):
                    require("admin" in cred.scopes, 403, "SCOPE_DENIED")
                    if action in ("stop", "revoke"):
                        # A valid emergency request already returned above; this path
                        # is reached only after a rejected control-plane attempt.
                        # Re-check types so callers get explicit normal-path errors.
                        if action == "stop":
                            exact(body, ())
                        else:
                            exact(body, ("credential_id",))
                            ident = body["credential_id"]
                            require(type(ident) is str and ident in self.by_id, 404, "NOT_FOUND")
                            require("admin" not in self.by_id[ident].scopes, 403, "ADMIN_REVOKE_DENIED")
                        raise ApiError(403, "EMERGENCY_DENIED")
                    status, data = self._admin(action, body)
                else:
                    require(action in cred.scopes and "admin" not in cred.scopes,
                            403, "SCOPE_DENIED")
                    require(not self.stopped, 423, "STOPPED")
                    status, data = self._worker(action, cred, body)
                    candidate = body.get("job_id")
                    jobid = candidate if type(candidate) is str else None
                self.event(action, "OK", cred, jobid)
                return status, data
            except ApiError as exc:
                self.event(action, exc.code, cred)
                return exc.status, {"error": exc.code}

    def _admin(self, action, b):
        if action == "provision":
            exact(b, ("tenant", "worker", "project_id", "purpose", "scopes", "ttl_seconds"))
            require(not self.stopped, 423, "STOPPED")
            t, alias, scopes, ttl = b["tenant"], b["worker"], b["scopes"], b["ttl_seconds"]
            require(type(t) is str and t in ELIGIBLE and type(alias) is str and alias in ELIGIBLE[t],
                    403, "NOT_ELIGIBLE")
            approval = APPROVED.get(t, {})
            require(approval.get("verified_nonprofit") is True and
                    b["project_id"] == approval.get("project_id") and
                    b["purpose"] == approval.get("purpose") == "PUBLIC_BENEFIT",
                    403, "PROJECT_OR_PURPOSE_DENIED")
            require(type(scopes) is list and 1 <= len(scopes) <= 4 and
                    all(type(v) is str and v in WORKER_SCOPES for v in scopes) and
                    len(set(scopes)) == len(scopes))
            require(integer(ttl, 1, 900))
            ident = self.active_alias.get((t, alias))
            # Explicit revoke before rotation; finite credentials per synthetic demo.
            require(ident is None or ident in self.revoked, 409, "ALIAS_ALREADY_PROVISIONED")
            require(len(self.by_id) < 32, 429, "CREDENTIAL_CAP")
            c, token = self.provision(t, alias, b["project_id"], scopes, ttl)
            return 201, {"credential_id": c.identifier, "token": token,
                         "expires_in": ttl, "scopes": sorted(c.scopes), "project_id": c.project_id}
        require(action == "audit", 403, "EMERGENCY_DENIED")
        exact(b, ())
        return 200, {"stopped": self.stopped, "audit": list(self.audit),
                     "audit_truncated": self.seq > len(self.audit)}

    def _worker(self, action, c, b):
        fields = {"tenant", "project_id", "purpose", "context_id", "job_id"}
        fields |= {"request_id"} if action != "read" else set()
        if action == "submit":
            fields |= {"kind", "payload"}
        if action == "complete":
            fields |= {"fence", "result"}
        exact(b, fields)
        tenant = self._tenant(c, b)
        jobkey = self._job_key(tenant, b)
        if action == "read":
            j = self.jobs.get(jobkey)
            require(j is not None, 404, "NOT_FOUND")
            return 200, self._public(j)
        rk, digest, prior = self._request(c, action, b)
        if prior:
            return self._replay(prior, action, c)
        j = self.jobs.get(jobkey)
        if action == "submit":
            require(b["kind"] == "SYNTHETIC_SUM")
            exact(b["payload"], ("values",))
            vals = b["payload"]["values"]
            require(type(vals) is list and 1 <= len(vals) <= 8 and
                    all(integer(v, 0, 100) for v in vals))
            binding = self.job_context.get((tenant, b["job_id"]))
            require(binding is None or binding == b["context_id"], 409, "CONTEXT_MISMATCH")
            if j:
                require(j["values"] == tuple(vals), 409, "JOB_BODY_MISMATCH")
                code, resp = 200, self._public(j)
            else:
                require(sum(1 for k in self.jobs if k[0] == tenant) < MAX_JOBS, 429, "JOB_CAP")
                j = {"context_id": b["context_id"], "job_id": b["job_id"],
                     "values": tuple(vals), "state": "READY", "fence": 0,
                     "lease_to": 0.0, "claim_credential": None}
                self.jobs[jobkey] = j
                self.job_context[(tenant, b["job_id"])] = b["context_id"]
                code, resp = 201, self._public(j)
        elif action == "claim":
            require(j is not None, 404, "NOT_FOUND")
            require(self._state_of(j) in ("READY", "LEASE_EXPIRED"), 409, "NOT_CLAIMABLE")
            j["fence"] += 1
            j["lease_to"] = self.clock() + LEASE
            j["claim_credential"] = c.identifier
            j["state"] = "CLAIMED"
            code, resp = 200, self._public(j) | {"lease_seconds": LEASE,
                                                "payload": {"values": list(j["values"])}}
        else:
            require(j is not None, 404, "NOT_FOUND")
            require(integer(b["fence"], 1, 1_000_000))
            exact(b["result"], ("sum", "count"))
            require(integer(b["result"]["sum"], 0, 800) and integer(b["result"]["count"], 1, 8))
            require(self._state_of(j) == "CLAIMED" and j["fence"] == b["fence"] and
                    j["claim_credential"] == c.identifier, 409, "STALE_OR_WRONG_CLAIM")
            require(b["result"] == {"sum": sum(j["values"]), "count": len(j["values"])},
                    422, "RESULT_MISMATCH")
            j["state"] = "COMPLETE"
            code, resp = 200, self._public(j) | {"verified_synthetic_result": True}
        self._save_request(rk, digest, code, resp, jobkey, j["fence"])
        return code, resp

ROUTES = {
    "/v1/admin/provision": "provision", "/v1/admin/revoke": "revoke",
    "/v1/admin/stop": "stop", "/v1/admin/audit": "audit",
    "/v1/jobs/submit": "submit", "/v1/jobs/claim": "claim",
    "/v1/jobs/complete": "complete", "/v1/jobs/status": "read"}

class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.0"
    server_version = "4PeaceSyntheticDemo"
    sys_version = ""
    def log_message(self, *_):
        pass  # Never use default request-line/header logs.

    def setup(self):
        super().setup()
        self.connection.settimeout(2)

    def reply(self, status, payload):
        data = canonical(payload)
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(data)
        self.close_connection = True

    def do_POST(self):
        try:
            require(self.client_address[0] == "127.0.0.1", 403, "LOOPBACK_ONLY")
            require(self.headers.get_all("Transfer-Encoding") is None, 400, "NO_CHUNKED")
            sizes = self.headers.get_all("Content-Length") or []
            require(len(sizes) == 1 and re.fullmatch(r"[0-9]{1,7}", sizes[0]) is not None,
                    411, "LENGTH_REQUIRED")
            length = int(sizes[0])
            require(0 < length <= MAX_BODY, 413, "BODY_LIMIT")
            require(self.headers.get("Content-Type", "").split(";")[0].strip() == "application/json",
                    415, "JSON_REQUIRED")
            auth = self.headers.get_all("Authorization") or []
            require(len(auth) == 1 and auth[0].startswith("Bearer "), 401, "UNAUTHORIZED")
            data = self.rfile.read(length)
            require(len(data) == length, 400, "TRUNCATED_BODY")
            status, payload = self.server.state.execute(self.path, auth[0][7:], data)
            self.reply(status, payload)
        except ApiError as exc:
            with self.server.state.lock:
                self.server.state.event("transport", exc.code)
            self.reply(exc.status, {"error": exc.code})
        except (TimeoutError, ConnectionError):
            self.close_connection = True

    def do_GET(self):
        self.reply(405, {"error": "METHOD_DENIED"})
    do_PUT = do_DELETE = do_PATCH = do_OPTIONS = do_HEAD = do_GET

def create_demo_server(host="127.0.0.1", port=0, clock=time.monotonic):
    """Synthetic only. Bootstrap credential returned only to owning in-process caller."""
    if host != "127.0.0.1":
        raise ValueError("only 127.0.0.1 is permitted")
    state = State(clock)
    steward = state.bootstrap()
    server = HTTPServer((host, port), Handler)
    server.state = state
    return server, steward
