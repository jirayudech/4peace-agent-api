"""Sanitized actual HTTP regression demonstration. No bearer values in output."""
import json
import sys
from test_api import Harness
from agent_api import RATE
events=[]
def network_guard(event,args):
    if event in ("socket.bind","socket.connect"):
        address=args[1]
        if not isinstance(address,tuple) or address[0]!="127.0.0.1":
            raise PermissionError("loopback only")
        events.append(event)
sys.addaudithook(network_guard)
scenarios=[]
def get_status(result,expected):
    status,data=result
    assert status==expected
    return {"http_status":status,"error":data.get("error"),"stopped":data.get("stopped"),"revoked":data.get("revoked")}
h=Harness()
try:
    # Exactly saturate admin/audit quota; then authenticated STOP is still effective.
    for _ in range(RATE):get_status(h.call("/v1/admin/audit",{},h.admin),200)
    normal=get_status(h.call("/v1/admin/audit",{},h.admin),429)
    stop=get_status(h.call("/v1/admin/stop",{},h.admin),200)
    count=h.server.state.seq
    repeated=get_status(h.call("/v1/admin/stop",{},h.admin),200)
    assert h.server.state.seq==count and h.server.state.stopped
    scenarios.append({"case":"admin_read_budget_exhausted","audit_reads":RATE,"normal_after":normal,
                      "authenticated_stop":stop,"repeat_stop":repeated,"state_stopped":True,
                      "repeat_audit_growth":h.server.state.seq-count})
finally:h.close()
h=Harness()
try:
    worker,c=h.token()
    get_status(h.submit(worker),201)
    for _ in range(254):get_status(h.call("/v1/jobs/status",h.base(),"A"*43),401)
    normal=get_status(h.call("/v1/jobs/status",h.base(),worker),429)
    invalid=get_status(h.call("/v1/admin/stop",{}, "A"*43),429)
    assert not h.server.state.stopped
    stop=get_status(h.call("/v1/admin/stop",{},h.admin),200)
    revoke=get_status(h.call("/v1/admin/revoke",{"credential_id":c},h.admin),200)
    assert h.server.state.stopped and c in h.server.state.revoked
    scenarios.append({"case":"global_budget_exhausted","setup_requests":2,"forged_token_attempts":254,
                      "normal_after":normal,"unauth_emergency_denied":invalid,
                      "authenticated_stop":stop,"authenticated_revoke":revoke,
                      "state_stopped":True,"credential_revoked":True})
finally:h.close()
print(json.dumps({"scope":"synthetic loopback only","scenarios":scenarios,
                  "network_events_count":len(events),"network_hosts":["127.0.0.1"],
                  "servers_closed":True,"production":"HOLD"},indent=2))
