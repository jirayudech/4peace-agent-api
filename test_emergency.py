"""V2 actual localhost HTTP regression suite; never output any token."""
import unittest
from test_api import Harness
from agent_api import RATE,LEASE

class EmergencyTest(unittest.TestCase):
    def setUp(self):self.h=Harness()
    def tearDown(self):self.h.close()
    def ok(self,r,status):self.assertEqual(r[0],status);return r[1]
    def bad(self,r,status,code):self.assertEqual(r[0],status);self.assertEqual(r[1].get("error"),code)
    def control(self,action,body=None,token=None):
        return self.h.call("/v1/admin/"+action,body or {},self.h.admin if token is None else token)
    def test_01_admin_audit_budget_cannot_block_STOP(self):
        for _ in range(RATE):
            self.ok(self.control("audit"),200)
        self.bad(self.control("audit"),429,"RATE_LIMIT")
        self.assertTrue(self.ok(self.control("stop"),200)["stopped"])
        self.assertTrue(self.h.server.state.stopped)
        self.bad(self.control("audit"),429,"RATE_LIMIT")
    def test_02_admin_rate_cannot_block_revoke_or_STOP(self):
        worker,c=self.h.token()
        for _ in range(RATE-1):self.ok(self.control("audit"),200)
        self.bad(self.control("audit"),429,"RATE_LIMIT")
        self.assertTrue(self.ok(self.control("revoke",{"credential_id":c}),200)["revoked"])
        self.bad(self.h.submit(worker),401,"UNAUTHORIZED")
        self.assertTrue(self.ok(self.control("stop"),200)["stopped"])
    def test_03_global_bad_token_exhaustion_cannot_block_STOP_REVOKE(self):
        worker,c=self.h.token()
        self.ok(self.h.submit(worker),201)
        # Exact V1 failure scenario: two setup requests + 254 bad-token calls.
        for _ in range(254):
            self.bad(self.h.call("/v1/jobs/status",self.h.base(),"A"*43),401,"UNAUTHORIZED")
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),worker),429,"RATE_LIMIT")
        self.assertTrue(self.ok(self.control("stop"),200)["stopped"])
        self.assertTrue(self.ok(self.control("revoke",{"credential_id":c}),200)["revoked"])
        self.assertTrue(self.h.server.state.stopped)
        self.assertIn(c,self.h.server.state.revoked)
        self.bad(self.control("audit"),429,"RATE_LIMIT")
        self.h.clock.advance(60)
        self.bad(self.h.submit(worker),401,"UNAUTHORIZED")
        self.assertTrue(self.ok(self.control("audit"),200)["stopped"])
    def test_04_repeat_emergency_transitions_audit_once(self):
        worker,c=self.h.token()
        self.ok(self.control("stop"),200)
        self.ok(self.control("revoke",{"credential_id":c}),200)
        count=self.h.server.state.seq
        for _ in range(80):
            self.assertEqual(self.ok(self.control("stop"),200),{"stopped":True})
            self.assertEqual(self.ok(self.control("revoke",{"credential_id":c}),200),{"revoked":True})
        self.assertEqual(self.h.server.state.seq,count)
        self.assertEqual(len(self.h.server.state.revoked),1)
    def test_05_wrong_scope_cannot_priority(self):
        worker,c=self.h.token()
        self.bad(self.control("stop",token=worker),403,"SCOPE_DENIED")
        self.bad(self.control("revoke",{"credential_id":c},worker),403,"SCOPE_DENIED")
        self.assertFalse(self.h.server.state.stopped)
        self.assertNotIn(c,self.h.server.state.revoked)
    def test_06_invalid_unauth_priority_still_limited(self):
        for _ in range(256):
            self.bad(self.control("stop",token="A"*43),401,"UNAUTHORIZED")
        self.bad(self.control("stop",token="A"*43),429,"RATE_LIMIT")
        self.assertFalse(self.h.server.state.stopped)
        self.assertTrue(self.ok(self.control("stop"),200)["stopped"])
    def test_07_malformed_admin_body_no_bypass(self):
        worker,c=self.h.token()
        self.bad(self.control("stop",{"extra":1}),400,"INVALID_INPUT")
        self.bad(self.control("revoke",{"credential_id":c,"extra":1}),400,"INVALID_INPUT")
        self.bad(self.h.call("/v1/admin/stop",token=self.h.admin,raw=b'{"a":1,"a":2}'),400,"INVALID_JSON")
        self.assertNotIn(c,self.h.server.state.revoked)
        self.assertFalse(self.h.server.state.stopped)
    def test_08_malformed_under_exhaustion_no_bypass(self):
        for _ in range(RATE):self.ok(self.control("audit"),200)
        self.bad(self.control("stop",{"extra":1}),429,"RATE_LIMIT")
        self.bad(self.control("revoke",{"credential_id":"missing"}),429,"RATE_LIMIT")
        self.assertFalse(self.h.server.state.stopped)
        self.assertTrue(self.ok(self.control("stop"),200)["stopped"])
    def test_09_expired_admin_no_emergency(self):
        self.h.clock.advance(3600)
        self.bad(self.control("stop"),401,"UNAUTHORIZED")
        self.assertFalse(self.h.server.state.stopped)
    def test_10_revoked_worker_no_emergency(self):
        worker,c=self.h.token()
        self.ok(self.control("revoke",{"credential_id":c}),200)
        self.bad(self.control("stop",token=worker),401,"UNAUTHORIZED")
        self.assertFalse(self.h.server.state.stopped)
    def test_11_steward_self_revoke_rejected(self):
        ident=next(c.identifier for c in self.h.server.state.by_id.values() if "admin" in c.scopes)
        self.bad(self.control("revoke",{"credential_id":ident}),403,"ADMIN_REVOKE_DENIED")
        self.assertNotIn(ident,self.h.server.state.revoked)
    def test_12_unknown_path_and_path_traversal_no_priority(self):
        self.bad(self.h.call("/v1/admin/../admin/stop",{},self.h.admin),404,"ROUTE_NOT_FOUND")
        self.bad(self.h.call("/v1/admin/stop?x=1",{},self.h.admin),404,"ROUTE_NOT_FOUND")
        self.assertFalse(self.h.server.state.stopped)
    def test_13_tenant_same_ids_isolated_reclaim_and_expiry(self):
        a,_=self.h.token()
        b,_=self.h.token(tenant="charity-b",alias="worker-b")
        a2,_=self.h.token(alias="worker-a2")
        self.ok(self.h.submit(a),201)
        self.ok(self.h.submit(b,tenant="charity-b"),201)
        self.ok(self.h.claim(a),200)
        self.ok(self.h.claim(b,tenant="charity-b"),200)
        self.h.clock.advance(LEASE)
        claim=self.ok(self.h.claim(a2),200);self.assertEqual(claim["fence"],2)
        self.bad(self.h.complete(a),409,"STALE_OR_WRONG_CLAIM")
        self.ok(self.h.complete(a2,fence=2),200)
        self.assertEqual(self.ok(self.h.call("/v1/jobs/status",self.h.base(tenant="charity-b"),b),200)["state"],"LEASE_EXPIRED")
    def test_14_worker_budget_exhaustion_does_not_block_control(self):
        w,c=self.h.token()
        for _ in range(RATE):
            self.bad(self.h.call("/v1/jobs/status",self.h.base(),w),404,"NOT_FOUND")
        self.bad(self.h.call("/v1/jobs/status",self.h.base(),w),429,"RATE_LIMIT")
        self.ok(self.control("stop"),200);self.ok(self.control("revoke",{"credential_id":c}),200)
        self.assertTrue(self.h.server.state.stopped)
    def test_15_non_emergency_admin_routes_still_limited(self):
        for _ in range(RATE):self.ok(self.control("audit"),200)
        self.bad(self.h.provision(),429,"RATE_LIMIT")
        self.bad(self.control("audit"),429,"RATE_LIMIT")
    def test_16_readonly_admin_identity_cannot_be_forged(self):
        # Token tenant/scope comes solely from server record; user body cannot elevate it.
        w,_=self.h.token()
        self.bad(self.control("stop",{"tenant":"steward","scope":"admin"},w),403,"SCOPE_DENIED")
        self.assertFalse(self.h.server.state.stopped)
if __name__=="__main__":unittest.main(verbosity=2)
