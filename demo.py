"""Run a complete, ephemeral, real HTTP roundtrip without printing any credential."""
import http.client
import json
import sys
import threading
from agent_api import create_demo_server

network_events=[]
def audit(event,args):
    if event in ("socket.bind","socket.connect"):
        addr=args[1]
        if not isinstance(addr,tuple) or addr[0]!="127.0.0.1":
            raise PermissionError("demo permits loopback only")
        network_events.append({"operation":event,"host":"127.0.0.1"})
sys.addaudithook(audit)

srv,steward=create_demo_server()
thread=threading.Thread(target=srv.serve_forever,kwargs={"poll_interval":.01},daemon=True)
thread.start()
port=srv.server_address[1]
steps=[]
def call(path,body,token):
    c=http.client.HTTPConnection("127.0.0.1",port,timeout=3)
    try:
        c.request("POST",path,json.dumps(body).encode(),{"Content-Type":"application/json","Authorization":"Bearer "+token})
        r=c.getresponse()
        return r.status,json.loads(r.read())
    finally:c.close()
def record(name,actual,expected,selector=None):
    code,data=actual
    assert code==expected,(name,code,expected)
    out={"step":name,"http_status":code}
    if selector:
        for key in selector:out[key]=data[key]
    steps.append(out)
    return data
try:
    provision={"tenant":"charity-a","worker":"worker-a","project_id":"SYNTHETIC-LEARNING",
               "purpose":"PUBLIC_BENEFIT","scopes":["submit","claim","complete","read"],"ttl_seconds":900}
    data=record("one steward-approved synthetic worker credential",
                call("/v1/admin/provision",provision,steward),201,["expires_in","scopes","project_id"])
    worker=data["token"];credential=data["credential_id"]
    base={"tenant":"charity-a","project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT",
          "context_id":"CTX-0001","job_id":"JOB-0001"}
    record("submit",call("/v1/jobs/submit",base|{"request_id":"REQ-0001","kind":"SYNTHETIC_SUM","payload":{"values":[3,4]}},worker),201,["state","fence"])
    claim=record("claim",call("/v1/jobs/claim",base|{"request_id":"REQ-0002"},worker),200,["state","fence","lease_seconds"])
    result={"sum":sum(claim["payload"]["values"]),"count":len(claim["payload"]["values"])}
    complete=base|{"request_id":"REQ-0003","fence":claim["fence"],"result":result}
    record("complete",call("/v1/jobs/complete",complete,worker),200,["state","verified_synthetic_result"])
    record("terminal replay (no new job)",call("/v1/jobs/complete",complete,worker),200,["state","replay"])
    record("personal purpose denied",call("/v1/jobs/status",base|{"purpose":"PERSONAL"},worker),403,["error"])
    record("STOP",call("/v1/admin/stop",{},steward),200,["stopped"])
    record("post-STOP request denied",call("/v1/jobs/status",base,worker),423,["error"])
    record("revoke",call("/v1/admin/revoke",{"credential_id":credential},steward),200,["revoked"])
    record("revoked credential denied",call("/v1/jobs/status",base,worker),401,["error"])
    audit_data=record("audit read",call("/v1/admin/audit",{},steward),200,["stopped","audit_truncated"])
    serialized=json.dumps(audit_data)
    assert worker not in serialized and steward not in serialized and '"payload"' not in serialized
    assert len(srv.state.jobs)==1
finally:
    srv.shutdown();srv.server_close();thread.join(timeout=2)
print(json.dumps({"scope":"SYNTHETIC_LOOPBACK_ONLY","steps":steps,
                  "audit_records_read":len(audit_data["audit"]),
                  "logical_jobs":1,"network_event_count":len(network_events),
                  "network_hosts":sorted({e["host"] for e in network_events}),
                  "server_closed":not thread.is_alive(),
                  "no_secrets_in_output":True,
                  "production_readiness":"HOLD"},indent=2))
