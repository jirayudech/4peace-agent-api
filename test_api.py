"""Actual HTTP loopback tests. Secrets are generated in memory; no secrets printed."""
import concurrent.futures
import http.client
import json
import threading
import unittest
from agent_api import create_demo_server, RATE, LEASE

class Clock:
    def __init__(self):
        self.now = 100.0
    def __call__(self):
        return self.now
    def advance(self, delta):
        self.now += delta

class Harness:
    def __init__(self):
        self.clock = Clock()
        self.server, self.admin = create_demo_server(clock=self.clock)
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": .01}, daemon=True)
        self.thread.start()
        self.port = self.server.server_address[1]
    def close(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
    def call(self, path, body=None, token=None, raw=None, headers=None, method="POST"):
        # Only actual localhost HTTP. No external URL, file, command or service.
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            data = raw if raw is not None else json.dumps(body if body is not None else {}).encode()
            h = {"Content-Type": "application/json"}
            if token is not None:
                h["Authorization"] = "Bearer " + token
            if headers:
                h.update(headers)
            conn.request(method, path, body=data, headers=h)
            resp = conn.getresponse()
            return resp.status, json.loads(resp.read())
        finally:
            conn.close()
    def provision(self, tenant="charity-a", alias="worker-a", scopes=None, ttl=900, **overrides):
        body = {"tenant":tenant,"worker":alias,"project_id":"SYNTHETIC-LEARNING",
                "purpose":"PUBLIC_BENEFIT","scopes":scopes or ["submit","claim","complete","read"],
                "ttl_seconds":ttl}
        body.update(overrides)
        return self.call("/v1/admin/provision",body,self.admin)
    @staticmethod
    def base(job=1, context=1, tenant="charity-a", request=None):
        b={"tenant":tenant,"project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT",
           "context_id":f"CTX-{context:04d}","job_id":f"JOB-{job:04d}"}
        if request is not None:b["request_id"]=f"REQ-{request:04d}"
        return b
    def submit(self, tok, values=None, **kw):
        body=self.base(**({"request":1}|kw))
        return self.call("/v1/jobs/submit", body|{"kind":"SYNTHETIC_SUM","payload":{"values":values if values is not None else [3,4]}},tok)
    def claim(self,tok,**kw):
        return self.call("/v1/jobs/claim",self.base(**({"request":2}|kw)),tok)
    def complete(self,tok,fence=1, result=None,**kw):
        return self.call("/v1/jobs/complete",self.base(**({"request":3}|kw))|
                         {"fence":fence,"result":result if result is not None else {"sum":7,"count":2}},tok)
    def token(self, **kw):
        status,data=self.provision(**kw)
        if status != 201:raise AssertionError("expected synthetic worker credential")
        return data["token"],data["credential_id"]

class APITest(unittest.TestCase):
    def setUp(self):
        self.h=Harness()
    def tearDown(self):
        self.h.close()
    def ok(self,r,status):
        self.assertEqual(r[0],status)
        return r[1]
    def bad(self,r,status,code):
        self.assertEqual(r[0],status)
        self.assertEqual(r[1].get("error"),code)
    def test_01_http_roundtrip(self):
        t,_=self.h.token()
        self.assertEqual(self.ok(self.h.submit(t),201)["state"],"READY")
        claim=self.ok(self.h.claim(t),200)
        self.assertEqual(claim["payload"]["values"],[3,4])
        self.assertTrue(self.ok(self.h.complete(t),200)["verified_synthetic_result"])
        self.assertEqual(self.ok(self.h.call("/v1/jobs/status",self.h.base(),t),200)["state"],"COMPLETE")
    def test_02_no_credential(self):
        self.bad(self.h.call("/v1/jobs/status",self.h.base()),401,"UNAUTHORIZED")
    def test_03_forged_credential(self):
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),"A"*43),401,"UNAUTHORIZED")
    def test_04_wrong_scope(self):
        t,_=self.h.token(alias="reader-a",scopes=["read"])
        self.bad(self.h.submit(t),403,"SCOPE_DENIED")
    def test_05_admin_worker_denied(self):
        self.bad(self.h.submit(self.h.admin),403,"SCOPE_DENIED")
    def test_06_worker_admin_denied(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/admin/stop",{},t),403,"SCOPE_DENIED")
    def test_07_cross_tenant(self):
        t,_=self.h.token()
        self.bad(self.h.submit(t,tenant="charity-b"),403,"TENANT_DENIED")
    def test_08_nonprofit_unverified(self):
        self.bad(self.h.provision(tenant="unverified-charity"),403,"NOT_ELIGIBLE")
    def test_09_commercial_tenant(self):
        self.bad(self.h.provision(tenant="commercial-example"),403,"NOT_ELIGIBLE")
    def test_10_personal_purpose(self):
        self.bad(self.h.provision(purpose="PERSONAL"),403,"PROJECT_OR_PURPOSE_DENIED")
    def test_11_unknown_project(self):
        self.bad(self.h.provision(project_id="UNKNOWN"),403,"PROJECT_OR_PURPOSE_DENIED")
    def test_12_worker_wrong_project(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/status",self.h.base()|{"project_id":"UNKNOWN"},t),403,"PROJECT_OR_PURPOSE_DENIED")
    def test_13_worker_wrong_purpose(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/status",self.h.base()|{"purpose":"COMMERCIAL"},t),403,"PROJECT_OR_PURPOSE_DENIED")
    def test_14_scope_escalation(self):
        self.bad(self.h.provision(scopes=["admin"]),400,"INVALID_INPUT")
    def test_15_duplicate_provision(self):
        self.h.token()
        self.bad(self.h.provision(),409,"ALIAS_ALREADY_PROVISIONED")
    def test_16_expired_token(self):
        t,_=self.h.token(ttl=1)
        self.h.clock.advance(1)
        self.bad(self.h.submit(t),401,"UNAUTHORIZED")
    def test_17_revoked_token(self):
        t,c=self.h.token()
        self.ok(self.h.call("/v1/admin/revoke",{"credential_id":c},self.h.admin),200)
        self.bad(self.h.submit(t),401,"UNAUTHORIZED")
    def test_18_stop_denies_replay_and_claim(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201)
        self.ok(self.h.call("/v1/admin/stop",{},self.h.admin),200)
        self.bad(self.h.submit(t),423,"STOPPED")
        self.bad(self.h.claim(t),423,"STOPPED")
        self.bad(self.h.provision(alias="worker-a2"),423,"STOPPED")
        self.assertTrue(self.ok(self.h.call("/v1/admin/audit",{},self.h.admin),200)["stopped"])
    def test_19_invalid_json(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/submit",token=t,raw=b'{["malformed"'),400,"INVALID_JSON")
    def test_20_duplicate_json_key(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/submit",token=t,raw=b'{"a":1,"a":2}'),400,"INVALID_JSON")
    def test_21_nonfinite(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/submit",token=t,raw=b'{"x":NaN}'),400,"INVALID_JSON")
    def test_22_body_limit(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/submit",token=t,raw=b"x"*4097),413,"BODY_LIMIT")
    def test_23_no_arbitrary_command_url(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/submit",self.h.base(request=1)|{"kind":"SYNTHETIC_SUM","payload":{"values":[1],"command":"placeholder","url":"placeholder"}},t),400,"INVALID_INPUT")
    def test_24_bool_not_integer(self):
        t,_=self.h.token()
        self.bad(self.h.submit(t,values=[True,4]),400,"INVALID_INPUT")
    def test_25_idempotency_exact_submit(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201)
        self.assertTrue(self.ok(self.h.submit(t),200)["replay"])
        self.assertEqual(len(self.h.server.state.jobs),1)
    def test_26_idempotency_body_mismatch(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201)
        self.bad(self.h.submit(t,values=[1]),409,"IDEMPOTENCY_MISMATCH")
    def test_27_job_body_and_context_mismatch(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201)
        self.bad(self.h.submit(t,values=[1],request=4),409,"JOB_BODY_MISMATCH")
        self.bad(self.h.submit(t,context=2,request=5),409,"CONTEXT_MISMATCH")
    def test_28_duplicate_claim(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201)
        self.ok(self.h.claim(t),200)
        self.assertTrue(self.ok(self.h.claim(t),200)["replay"])
        self.bad(self.h.claim(t,request=4),409,"NOT_CLAIMABLE")
    def test_29_wrong_worker_complete(self):
        t,_=self.h.token()
        other,_=self.h.token(alias="worker-a2")
        self.ok(self.h.submit(t),201);self.ok(self.h.claim(t),200)
        self.bad(self.h.complete(other),409,"STALE_OR_WRONG_CLAIM")
    def test_30_expired_lease_and_stale_replay(self):
        t,_=self.h.token();other,_=self.h.token(alias="worker-a2")
        self.ok(self.h.submit(t),201)
        self.ok(self.h.claim(t),200)
        self.h.clock.advance(LEASE)
        self.bad(self.h.claim(t),409,"STALE_REPLAY")
        new=self.ok(self.h.claim(other),200)
        self.assertEqual(new["fence"],2)
        self.bad(self.h.complete(t),409,"STALE_OR_WRONG_CLAIM")
        self.ok(self.h.complete(other,fence=2),200)
    def test_31_wrong_result(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201);self.ok(self.h.claim(t),200)
        self.bad(self.h.complete(t,result={"sum":9,"count":2}),422,"RESULT_MISMATCH")
        self.ok(self.h.complete(t),200)
    def test_32_duplicate_complete(self):
        t,_=self.h.token()
        self.ok(self.h.submit(t),201);self.ok(self.h.claim(t),200)
        self.ok(self.h.complete(t),200)
        self.assertTrue(self.ok(self.h.complete(t),200)["replay"])
        self.bad(self.h.complete(t,request=4),409,"STALE_OR_WRONG_CLAIM")
    def test_33_rate_limit(self):
        t,_=self.h.token()
        for _ in range(RATE):
            self.bad(self.h.call("/v1/jobs/status",self.h.base(),t),404,"NOT_FOUND")
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),t),429,"RATE_LIMIT")
        self.h.clock.advance(60)
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),t),404,"NOT_FOUND")
    def test_34_job_cap(self):
        t,_=self.h.token()
        for i in range(16):self.ok(self.h.submit(t,job=i+1,request=i+1),201)
        self.bad(self.h.submit(t,job=17,request=17),429,"JOB_CAP")
    def test_35_audit_no_token_or_payload(self):
        t,_=self.h.token();self.ok(self.h.submit(t),201)
        text=json.dumps(self.ok(self.h.call("/v1/admin/audit",{},self.h.admin),200))
        self.assertNotIn(t,text);self.assertNotIn(self.h.admin,text)
        self.assertNotIn('"payload"',text);self.assertNotIn('"values"',text)
    def test_36_bind_nonloopback_denied(self):
        with self.assertRaises(ValueError):create_demo_server(host="0.0.0.0")
    def test_37_unknown_route_and_method(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/publish",{},t),404,"ROUTE_NOT_FOUND")
        self.bad(self.h.call("/v1/jobs/status",{},t,method="GET"),405,"METHOD_DENIED")
    def test_38_concurrent_claim_single_winner(self):
        t,_=self.h.token();other,_=self.h.token(alias="worker-a2")
        self.ok(self.h.submit(t),201)
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as ex:
            rs=list(ex.map(lambda tok:self.h.claim(tok),[t,other]))
        self.assertEqual(sorted(r[0] for r in rs),[200,409])
    def test_39_revoked_claim_cannot_complete(self):
        t,c=self.h.token();self.ok(self.h.submit(t),201);self.ok(self.h.claim(t),200)
        self.ok(self.h.call("/v1/admin/revoke",{"credential_id":c},self.h.admin),200)
        new,_=self.h.token()
        self.bad(self.h.complete(t),401,"UNAUTHORIZED")
        self.bad(self.h.complete(new),409,"STALE_OR_WRONG_CLAIM")
    def test_40_stale_submit_returns_current_state(self):
        t,_=self.h.token();self.ok(self.h.submit(t),201)
        self.ok(self.h.claim(t),200);self.ok(self.h.complete(t),200)
        self.assertEqual(self.ok(self.h.submit(t),200)["state"],"COMPLETE")
    def test_41_no_external_route(self):
        t,_=self.h.token()
        self.bad(self.h.call("http://example.invalid/",{},t),404,"ROUTE_NOT_FOUND")
        self.assertEqual(self.h.server.server_address[0],"127.0.0.1")
    def test_42_wrong_content_type(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),t,headers={"Content-Type":"text/plain"}),415,"JSON_REQUIRED")
    def test_43_cross_tenant_status(self):
        a,_=self.h.token()
        b,_=self.h.token(tenant="charity-b",alias="worker-b")
        self.ok(self.h.submit(a),201)
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),b),403,"TENANT_DENIED")
        self.bad(self.h.call("/v1/jobs/status",self.h.base(tenant="charity-b"),b),404,"NOT_FOUND")
    def test_44_invalid_id_no_personal_strings(self):
        t,_=self.h.token()
        self.bad(self.h.call("/v1/jobs/status",self.h.base()|{"job_id":"not-a-fixture-id"},t),400,"INVALID_INPUT")
    def test_45_provision_ttl_limits(self):
        self.bad(self.h.provision(ttl=901),400,"INVALID_INPUT")
    def test_46_bootstrap_once(self):
        from agent_api import ApiError
        with self.assertRaises(ApiError):
            self.h.server.state.bootstrap()
if __name__=="__main__":
    unittest.main(verbosity=2)
