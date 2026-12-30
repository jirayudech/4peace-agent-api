const result = (()=>{
"use strict";
// 4Peace mission-budget scope model; fictional non-transferable integer units, never money.
const MAX=1_000_000_000;
const integer=(n,min=0)=>Number.isSafeInteger(n)&&n>=min&&n<=MAX;
const exactKeys=(x,keys)=>!!x&&typeof x==="object"&&Object.keys(x).length===keys.length&&keys.every(k=>own(x,k));
const oid=s=>typeof s==="string"&&/^demo-[A-Za-z0-9-]{1,60}$/.test(s)&&!/[\x00-\x1f\x7f]/.test(s);
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const copy=o=>JSON.parse(JSON.stringify(o));
const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const mcapPolicy=freeze({
  tenant:"demo-mcap",
  authority:"MCAP-DEMO-STEWARDSHIP-FIXTURE", verifiedNonprofitFixture:true, currency:null,
  realFundsVerified:false, realSpendAuthority:0,
  period:"demo-period",start:100,end:200,rate:{maxReservations:2,windowTicks:10},units:{unrestricted:35,restricted:50},
  caps:{global:32,project:{"demo-peace":22,"demo-learning":15},vendor:{"demo-compute":25,"demo-tools":10}},
  credentials:{
    "demo-agent-a":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",pool:"unrestricted",cap:16,maxOrder:12,expires:180},
    "demo-agent-b":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",pool:"unrestricted",cap:12,maxOrder:12,expires:180},
    "demo-agent-c":{project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation",pool:"unrestricted",cap:10,maxOrder:10,expires:190},
    "demo-agent-d":{project:"demo-learning",vendor:"demo-compute",category:"demo-private-compute",pool:"unrestricted",cap:12,maxOrder:12,expires:190}},
  jobs:{
    "demo-job-1":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute"},
    "demo-job-2":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute"},
    "demo-job-3":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute"},
    "demo-job-4":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute"},
    "demo-job-5":{project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation"},
    "demo-job-6":{project:"demo-learning",vendor:"demo-compute",category:"demo-private-compute"},
    "demo-job-7":{project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation"},
    "demo-job-8":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute"}},
  // Controller-owned order and expected meter identity; actual meter outcome can be pending.
  orderSlots:{
    "demo-job-1":{order:"demo-order-1",meter:"demo-meter-j1"},
    "demo-job-2":{order:"demo-order-2",meter:"demo-meter-j2"},
    "demo-job-3":{order:"demo-order-3",meter:"demo-meter-j3"},
    "demo-job-4":{order:"demo-order-4",meter:"demo-meter-j4"},
    "demo-job-5":{order:"demo-order-5",meter:"demo-meter-j5"},
    "demo-job-6":{order:"demo-order-6",meter:"demo-meter-j6"},
    "demo-job-7":{order:"demo-order-7",meter:"demo-meter-j7"},
    "demo-job-8":{order:"demo-order-8",meter:"demo-meter-j8"}},
  // Independent closure proofs are fictional attestation fixtures, not caller flags.
  reconciliation:{
    "demo-recon-j3":{job:"demo-job-3",order:"demo-order-3",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",observed:170,status:"CANCELLED_NO_CHARGE"},
    "demo-recon-j6":{job:"demo-job-6",order:"demo-order-6",project:"demo-learning",vendor:"demo-compute",category:"demo-private-compute",observed:170,status:"CANCELLED_NO_CHARGE"},
    "demo-recon-j7":{job:"demo-job-7",order:"demo-order-7",project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation",observed:175,status:"CANCELLED_NO_CHARGE"},
    "demo-recon-j8":{job:"demo-job-8",order:"demo-order-8",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",observed:175,status:"CANCELLED_NO_CHARGE"}},
  // Immutable independent meter attestations stand in for real authenticated receipts.
  meter:{
    "demo-meter-j1":{job:"demo-job-1",order:"demo-order-1",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",units:6,observed:130,status:"ACCEPTED"},
    "demo-meter-j2":{job:"demo-job-2",order:"demo-order-2",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",units:7,observed:135,status:"ACCEPTED"},
    "demo-meter-j3":{job:"demo-job-3",order:"demo-order-3",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",units:0,observed:140,status:"NO_CHARGE"},
    "demo-meter-j4":{job:"demo-job-4",order:"demo-order-4",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",units:12,observed:145,status:"ACCEPTED"},
    "demo-meter-j5":{job:"demo-job-5",order:"demo-order-5",project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation",units:5,observed:150,status:"ACCEPTED"},
    "demo-meter-j6":{job:"demo-job-6",order:"demo-order-6",project:"demo-learning",vendor:"demo-compute",category:"demo-private-compute",units:4,observed:155,status:"REVIEW_HOLD"},
    "demo-meter-j7":{job:"demo-job-7",order:"demo-order-7",project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation",units:0,observed:160,status:"NO_CHARGE"},
    "demo-meter-j8":{job:"demo-job-8",order:"demo-order-8",project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",units:2,observed:90,status:"ACCEPTED"}}
});
const otherPolicy=freeze({...copy(mcapPolicy),tenant:"demo-other-nonprofit",authority:"OTHER-DEMO-STEWARDSHIP-FIXTURE",units:{unrestricted:12,restricted:70},caps:{global:12,project:{"demo-peace":12},vendor:{"demo-compute":12}},credentials:{"demo-other-agent":{project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",pool:"unrestricted",cap:12,maxOrder:12,expires:180}},jobs:{...copy(mcapPolicy.jobs)},meter:{...copy(mcapPolicy.meter)}});
const unverifiedPolicy=freeze({...copy(otherPolicy),tenant:"demo-unverified",verifiedNonprofitFixture:false,units:{unrestricted:0,restricted:0}});
const TENANTS=freeze({"demo-mcap":mcapPolicy,"demo-other-nonprofit":otherPolicy,"demo-unverified":unverifiedPolicy});
const fail=code=>({status:"HOLD",code,realSpendAuthority:0});
function fixture(tenant="demo-mcap") {
  if(!own(TENANTS,tenant))throw Error("Unknown synthetic tenant");
  const policy=TENANTS[tenant];
  let clock=110; // harness only, never an agent parameter
  let state={orders:{},receipts:{},revoked:{},stopped:false,audit:[],lastClock:110};
  function usage(s, filter=()=>true) {
    return Object.values(s.orders).filter(filter).reduce((sum,o)=>sum+(o.state==="RESERVED"?o.reserved:o.state==="SETTLED"?o.charged:0),0);
  }
  function invariant(s) {
    const rows=Object.values(s.orders);
    if(new Set(rows.map(x=>x.job)).size!==rows.length||!integer(usage(s))||usage(s)>policy.units.unrestricted||usage(s)>policy.caps.global) return false;
    for (const o of rows) {
      const a=policy.credentials[o.credential],j=policy.jobs[o.job],slot=policy.orderSlots[o.job];
      if(!a||!j||!slot||o.order!==slot.order||o.expectedMeter!==slot.meter||!integer(o.reserved,1)||!integer(o.charged)||!integer(o.released)||o.charged+o.released>o.reserved||o.pool!=="unrestricted"||
         o.tenant!==policy.tenant||!own(policy.caps.project,o.project)||!own(policy.caps.vendor,o.vendor)||o.project!==a.project||o.project!==j.project||o.vendor!==a.vendor||o.vendor!==j.vendor||o.category!==a.category||o.category!==j.category||
         o.reserved>a.maxOrder||!integer(o.reservedAt)||!["RESERVED","SETTLED","REFUNDED"].includes(o.state))return false;
      if(o.state==="RESERVED"&&(o.charged||o.released||o.receipt!==null))return false;
      if(o.state!=="RESERVED"&&(o.charged+o.released!==o.reserved||!own(s.receipts,o.receipt)||s.receipts[o.receipt]!==o.order))return false;
      if(o.state==="REFUNDED"&&o.charged!==0)return false;
    }
    for(const [id,a] of Object.entries(policy.credentials))if(usage(s,x=>x.credential===id)>a.cap)return false;
    for(const [id,cap] of Object.entries(policy.caps.project))if(usage(s,x=>x.project===id)>cap)return false;
    for(const [id,cap] of Object.entries(policy.caps.vendor))if(usage(s,x=>x.vendor===id)>cap)return false;
    if(Object.keys(s.receipts).length!==rows.filter(o=>o.state!=="RESERVED").length)return false;
    return s.audit.every((e,i)=>e.seq===i+1&&integer(e.clock)&&e.clock<=s.lastClock);
  }
  function commit(next,kind,fields) {
    next.lastClock=clock; next.audit.push({seq:next.audit.length+1,clock,kind,tenant,...fields});
    if(!invariant(next))return fail("ATOMIC_INVARIANT");
    state=next;return {status:"SIMULATED_OK",code:kind,realSpendAuthority:0};
  }
  function gate(credential) {
    if(state.stopped)return "STOP";
    if(policy.verifiedNonprofitFixture!==true)return "NONPROFIT_UNVERIFIED";
    if(!integer(clock)||clock<state.lastClock||clock<policy.start||clock>=policy.end)return "CLOCK_OR_PERIOD";
    if(!oid(credential)||!own(policy.credentials,credential))return "CREDENTIAL";
    if(own(state.revoked,credential))return "REVOKED";
    if(clock>=policy.credentials[credential].expires)return "EXPIRED";
    return null;
  }
  function reserve(x) {
    if(!x||typeof x!=="object")return fail("REQUEST");
    if(x.tenant!==tenant)return fail("TENANT");
    if(!exactKeys(x,["tenant","credential","order","job","project","vendor","category","pool","period","units"]))return fail("REQUEST_FIELDS");
    const denied=gate(x.credential);if(denied)return fail(denied);
    const a=policy.credentials[x.credential];
    // Only primitive symbolic identifiers and integer demo units; no financial instructions.
    if(!oid(x.order)||!oid(x.job)||!own(policy.jobs,x.job)||!integer(x.units,1))return fail("INPUT");
    const j=policy.jobs[x.job];
    if(x.period!==policy.period||x.pool!=="unrestricted"||x.pool!==a.pool||x.project!==a.project||x.project!==j.project||
       x.vendor!==a.vendor||x.vendor!==j.vendor||x.category!==a.category||x.category!==j.category)return fail("SCOPE");
    if(x.units>a.maxOrder)return fail("ORDER_CAP");
    const req={tenant,order:x.order,job:x.job,credential:x.credential,project:x.project,vendor:x.vendor,category:x.category,pool:x.pool,period:x.period,reserved:x.units};
    if(own(state.orders,x.order)){
      const o=state.orders[x.order];
      return Object.keys(req).every(k=>o[k]===req[k])?{status:"REPLAY",code:"RESERVE_REPLAY",realSpendAuthority:0}:fail("ORDER_CONFLICT");
    }
    if(Object.values(state.orders).some(o=>o.job===x.job))return fail("JOB_DUPLICATE");
    const slot=policy.orderSlots[x.job];const m=slot&&policy.meter[slot.meter];
    if(!slot||x.order!==slot.order||!m||m.job!==x.job||m.order!==x.order||m.project!==x.project||m.vendor!==x.vendor||m.category!==x.category||!["ACCEPTED","NO_CHARGE","REVIEW_HOLD"].includes(m.status))return fail("CANONICAL_ORDER_OR_METER");
    const next=copy(state);
    next.orders[x.order]={...req,expectedMeter:slot.meter,state:"RESERVED",charged:0,released:0,reservedAt:clock,receipt:null};
    if(!invariant(next))return fail("CAP_OR_INVARIANT");
    if(Object.values(state.orders).filter(o=>o.credential===x.credential&&clock-o.reservedAt<policy.rate.windowTicks).length>=policy.rate.maxReservations)return fail("RATE_LIMIT");
    return commit(next,"RESERVE",{order:x.order,project:x.project,units:x.units});
  }
  function resolve(x,kind) {
    if(!x||typeof x!=="object")return fail("REQUEST");
    if(x.tenant!==tenant)return fail("TENANT");
    if(!exactKeys(x,["tenant","credential","order","receipt"]))return fail("REQUEST_FIELDS");
    const denied=gate(x.credential);if(denied)return fail(denied);
    if(!oid(x.order)||!own(state.orders,x.order)||!oid(x.receipt)||!own(policy.meter,x.receipt))return fail("RECEIPT_OR_ORDER");
    const o=state.orders[x.order],m=policy.meter[x.receipt];
    if(o.credential!==x.credential||x.receipt!==o.expectedMeter||m.order!==o.order||m.job!==o.job||m.project!==o.project||
       m.vendor!==o.vendor||m.category!==o.category||m.observed<o.reservedAt||m.observed>clock||m.observed<policy.start||m.observed>=policy.end||
       !integer(m.units)||m.units>o.reserved||
       (kind==="SETTLE"?(m.status!=="ACCEPTED"||m.units===0):(m.status!=="NO_CHARGE"||m.units!==0)))return fail("METER_BINDING");
    if(o.state!=="RESERVED")return o.receipt===x.receipt&&o.state===(kind==="SETTLE"?"SETTLED":"REFUNDED")?
      {status:"REPLAY",code:"TERMINAL_REPLAY",realSpendAuthority:0}:fail("TERMINAL_CONFLICT");
    if(own(state.receipts,x.receipt))return fail("RECEIPT_DUPLICATE");
    const next=copy(state),n=next.orders[x.order];n.receipt=x.receipt;n.charged=m.units;n.released=n.reserved-m.units;
    n.state=kind==="SETTLE"?"SETTLED":"REFUNDED";next.receipts[x.receipt]=x.order;
    return commit(next,kind,{order:x.order,project:o.project,charged:n.charged,released:n.released,receipt:x.receipt});
  }
  function scopeView(credential) {
    const a=policy.credentials[credential],used=usage(state,o=>o.credential===credential);
    const poolAvailable=policy.units.unrestricted-usage(state);
    const scopeRemaining=Math.min(poolAvailable,policy.caps.global-usage(state),a.cap-used,policy.caps.project[a.project]-usage(state,o=>o.project===a.project),policy.caps.vendor[a.vendor]-usage(state,o=>o.vendor===a.vendor));
    const rateRemaining=Math.max(0,policy.rate.maxReservations-Object.values(state.orders).filter(o=>o.credential===credential&&clock-o.reservedAt<policy.rate.windowTicks).length);
    return {status:"SIMULATED_VIEW",tenant,credentialCap:a.cap,used,pool_available:poolAvailable,scope_remaining:scopeRemaining,max_next_reserve:rateRemaining===0?0:Math.max(0,Math.min(scopeRemaining,a.maxOrder)),rate_remaining:rateRemaining,realSpendAuthority:0};
  }
  const bindAgent=credential=>{
    if(!own(policy.credentials,credential))throw Error("Unknown credential fixture");
    const bind=(fn,x)=>!x||x.credential!==credential?fail("CREDENTIAL_BINDING"):fn(x);
    const view=x=>{if(!x||x.tenant!==tenant)return fail("TENANT");if(!exactKeys(x,["tenant","credential"]))return fail("REQUEST_FIELDS");const why=gate(credential);if(why)return fail(why);return scopeView(credential);};
    return Object.freeze({reserve:x=>bind(reserve,x),settle:x=>bind(y=>resolve(y,"SETTLE"),x),refund:x=>bind(y=>resolve(y,"REFUND"),x),view:x=>bind(view,x)});
  };
  const agent=bindAgent(Object.keys(policy.credentials)[0]);
  // Separate harness-only controls, not callable through the agent interface.
  function control(kind,fields,change) {
    const n=copy(state);change(n);
    const known=integer(clock)&&clock>=state.lastClock;const stamp=known?clock:state.lastClock;
    n.lastClock=stamp;n.audit.push({seq:n.audit.length+1,clock:stamp,clockKnown:known,kind,tenant,...fields});
    if(!invariant(n))return fail("ATOMIC_INVARIANT");state=n;return {status:"SIMULATED_OK",code:kind,realSpendAuthority:0};
  }
  function reconcileNoCharge(x) {
    if(!x||x.tenant!==tenant)return fail("TENANT");
    if(!exactKeys(x,["tenant","order","receipt"])||!oid(x.order)||!own(state.orders,x.order)||!oid(x.receipt)||!own(policy.reconciliation,x.receipt))return fail("RECONCILE_INPUT");
    if(!integer(clock)||clock<state.lastClock)return fail("RECONCILE_CLOCK");
    const o=state.orders[x.order],proof=policy.reconciliation[x.receipt],m=policy.meter[o.expectedMeter];
    if(proof.status!=="CANCELLED_NO_CHARGE"||proof.order!==o.order||proof.job!==o.job||proof.project!==o.project||proof.vendor!==o.vendor||proof.category!==o.category||
       proof.observed<o.reservedAt||proof.observed>clock)return fail("RECONCILE_BINDING");
    // A valid accepted charge cannot be turned into a refund, even after STOP or expiry.
    if(m.status==="ACCEPTED"&&m.observed>=o.reservedAt&&m.observed<=clock)return fail("RECONCILE_CHARGE_CONFLICT");
    if(o.state!=="RESERVED")return o.state==="REFUNDED"&&o.receipt===x.receipt?{status:"REPLAY",code:"RECONCILE_REPLAY",realSpendAuthority:0}:fail("TERMINAL_CONFLICT");
    if(own(state.receipts,x.receipt))return fail("RECEIPT_DUPLICATE");
    const n=copy(state),q=n.orders[x.order];q.receipt=x.receipt;q.state="REFUNDED";q.charged=0;q.released=q.reserved;n.receipts[x.receipt]=x.order;
    return commit(n,"RECONCILE_REFUND",{order:x.order,project:o.project,charged:0,released:q.released,receipt:x.receipt});
  }
  const steward=Object.freeze({
    reconcileNoCharge,
    stop:x=>{if(!x||x.tenant!==tenant)return fail("TENANT");if(state.stopped)return {status:"REPLAY",code:"STOPPED",realSpendAuthority:0};return control("STOP",{},n=>{n.stopped=true;});},
    revoke:x=>{if(!x||x.tenant!==tenant)return fail("TENANT");const credential=x.credential;if(!oid(credential)||!own(policy.credentials,credential))return fail("REVOKE_INPUT");if(own(state.revoked,credential))return {status:"REPLAY",code:"REVOKED",realSpendAuthority:0};return control("REVOKE",{credential},n=>{n.revoked[credential]=true;});}
  });
  const inspect=()=>{const s=copy(state),rows=Object.values(s.orders);const held=rows.filter(o=>o.state==="RESERVED").reduce((n,o)=>n+o.reserved,0),spent=rows.reduce((n,o)=>n+o.charged,0);return {tenant,state:s,pool_available:policy.units.unrestricted-held-spent,unrestricted:{allowed:policy.units.unrestricted,held,spent,available:policy.units.unrestricted-held-spent},restricted:{allowed:policy.units.restricted,held:0,spent:0},demoNewReservationsStopped:state.stopped,realSpendAuthority:0,invariant:invariant(state)}};
  return {agent,bindAgent,steward,inspect,setFixtureClock:n=>{clock=n;},policy}; // not a live service/API or authenticated separation
}

// Exact runnable test harness. Synthetic data only; no bank/payment operations.
const checks=[];
const check=(c,msg="assertion failed")=>{if(!c)throw Error(msg);};
const eq=(a,b,msg)=>check(JSON.stringify(a)===JSON.stringify(b),msg??"values differ");
function run(name,fn){try{fn();checks.push({name,pass:true});}catch(e){checks.push({name,pass:false,error:String(e.message)});}}
function setup(tenant="demo-mcap"){return fixture(tenant);}
const req=(n=1,kw={})=>({tenant:"demo-mcap",credential:"demo-agent-a",order:"demo-order-"+n,job:"demo-job-"+n,project:"demo-peace",vendor:"demo-compute",category:"demo-private-compute",pool:"unrestricted",period:"demo-period",units:10,...kw});
const res=(n=1,kw={})=>({tenant:"demo-mcap",credential:"demo-agent-a",order:"demo-order-"+n,receipt:"demo-meter-j"+n,...kw});
const bq=(n,units)=>req(n,{credential:"demo-agent-b",units});
const cq=(n,units)=>req(n,{credential:"demo-agent-c",project:"demo-learning",vendor:"demo-tools",category:"demo-private-validation",units});
const dq=(n,units)=>req(n,{credential:"demo-agent-d",project:"demo-learning",units});
const oq=(n,kw={})=>req(n,{tenant:"demo-other-nonprofit",credential:"demo-other-agent",...kw});
const or=(n,kw={})=>res(n,{tenant:"demo-other-nonprofit",credential:"demo-other-agent",...kw});
const ok=x=>check(x.status==="SIMULATED_OK"&&x.realSpendAuthority===0,"not simulated OK: "+JSON.stringify(x));
const deny=(f,fn,code)=>{let before=f.inspect();const out=fn();check(out.status==="HOLD"&&out.realSpendAuthority===0,"not HOLD "+JSON.stringify(out));if(code)eq(out.code,code);eq(f.inspect(),before,"denied operation mutated ledger");};
const replay=(f,fn)=>{let before=f.inspect();const out=fn();eq(out.status,"REPLAY");eq(f.inspect(),before,"replay mutated ledger");};
run("allowance is not a debit",()=>{const f=setup();eq(f.inspect().unrestricted,{allowed:35,held:0,spent:0,available:35});eq(f.inspect().realSpendAuthority,0);});
run("reserve exactly once",()=>{const f=setup();ok(f.agent.reserve(req()));eq(f.inspect().unrestricted,{allowed:35,held:10,spent:0,available:25});replay(f,()=>f.agent.reserve(req()));});
run("partial settlement releases unused units",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(130);ok(f.agent.settle(res()));eq(f.inspect().unrestricted,{allowed:35,held:0,spent:6,available:29});eq(f.inspect().state.orders["demo-order-1"].released,4);replay(f,()=>f.agent.settle(res()));});
run("no-charge refund exactly once",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(140);ok(f.agent.refund(res(3)));eq(f.inspect().unrestricted,{allowed:35,held:0,spent:0,available:35});replay(f,()=>f.agent.refund(res(3)));});
run("same job different order denied",()=>{const f=setup();ok(f.agent.reserve(req()));deny(f,()=>f.agent.reserve(req(2,{job:"demo-job-1"})),"JOB_DUPLICATE");});
run("same order changed units denied",()=>{const f=setup();ok(f.agent.reserve(req()));deny(f,()=>f.agent.reserve(req(1,{units:1})),"ORDER_CONFLICT");});
run("same order changed job denied",()=>{const f=setup();ok(f.agent.reserve(req()));deny(f,()=>f.agent.reserve(req(1,{job:"demo-job-2"})),"ORDER_CONFLICT");});
run("reserved max order boundary",()=>{const f=setup();ok(f.agent.reserve(req(1,{units:12})));deny(f,()=>f.agent.reserve(req(2,{units:13})),"ORDER_CAP");});
run("per credential cap across jobs",()=>{const f=setup();ok(f.agent.reserve(req(1,{units:12})));deny(f,()=>f.agent.reserve(req(2,{units:5})),"CAP_OR_INVARIANT");});
run("project cap across distinct credentials",()=>{const f=setup(),a=f.bindAgent("demo-agent-b");ok(f.agent.reserve(req(1,{units:12})));deny(f,()=>a.reserve(bq(2,11)),"CAP_OR_INVARIANT");});
run("vendor cap across projects",()=>{const f=setup(),b=f.bindAgent("demo-agent-b"),d=f.bindAgent("demo-agent-d");ok(f.agent.reserve(req(1,{units:12})));ok(b.reserve(bq(2,10)));deny(f,()=>d.reserve(dq(6,4)),"CAP_OR_INVARIANT");});
run("global cap separate from vendor and project caps",()=>{const f=setup(),b=f.bindAgent("demo-agent-b"),c=f.bindAgent("demo-agent-c"),d=f.bindAgent("demo-agent-d");ok(f.agent.reserve(req(1,{units:12})));ok(b.reserve(bq(2,10)));ok(c.reserve(cq(5,10)));deny(f,()=>d.reserve(dq(6,3)),"CAP_OR_INVARIANT");});
run("settled units still count toward cap",()=>{const f=setup();ok(f.agent.reserve(req(1,{units:12})));f.setFixtureClock(130);ok(f.agent.settle(res()));deny(f,()=>f.agent.reserve(req(2,{units:11})),"CAP_OR_INVARIANT");});
run("refunded allowance can fund different eligible job",()=>{const f=setup();ok(f.agent.reserve(req(3,{units:12})));f.setFixtureClock(140);ok(f.agent.refund(res(3)));ok(f.agent.reserve(req(2,{units:12})));eq(f.inspect().unrestricted.spent,0);});
run("restricted units never available for compute",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{pool:"restricted"})),"SCOPE");eq(f.inspect().restricted,{allowed:50,held:0,spent:0});});
run("wrong project",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{project:"demo-learning"})),"SCOPE");});
run("wrong vendor",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{vendor:"demo-tools"})),"SCOPE");});
run("wrong category",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{category:"demo-private-validation"})),"SCOPE");});
run("wrong period",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{period:"demo-next"})),"SCOPE");});
run("unauthorized job",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{job:"demo-unapproved"})),"INPUT");});
run("credential spoof within tenant",()=>{const f=setup();deny(f,()=>f.agent.reserve(bq(1,10)),"CREDENTIAL_BINDING");});
run("missing credential",()=>{const f=setup();const x=req();delete x.credential;deny(f,()=>f.agent.reserve(x),"CREDENTIAL_BINDING");});
run("zero, negative, fractional, NaN, boolean, string and overflow",()=>{const f=setup();for(const n of [0,-1,1.5,NaN,true,"1",MAX+1,Number.MAX_SAFE_INTEGER+1,Infinity])deny(f,()=>f.agent.reserve(req(1,{units:n})),"INPUT");});
run("unrecognized request fields rejected",()=>{const f=setup();deny(f,()=>f.agent.reserve({...req(),currency:"THB"}),"REQUEST_FIELDS");});
run("invalid order identifiers rejected",()=>{const f=setup();for(const s of ["__proto__","demo-a\n","",null])deny(f,()=>f.agent.reserve(req(1,{order:s})),"INPUT");});
run("expiry blocks new reservation",()=>{const f=setup();f.setFixtureClock(180);deny(f,()=>f.agent.reserve(req()),"EXPIRED");});
run("period ends exactly",()=>{const f=setup();f.setFixtureClock(200);deny(f,()=>f.agent.reserve(req()),"CLOCK_OR_PERIOD");});
run("time rollback blocks new activity",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(109);deny(f,()=>f.agent.reserve(req(2)),"CLOCK_OR_PERIOD");});
run("unknown clock blocks activity",()=>{const f=setup();f.setFixtureClock(NaN);deny(f,()=>f.agent.reserve(req()),"CLOCK_OR_PERIOD");});
run("settlement only after independently pinned meter time",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(129);deny(f,()=>f.agent.settle(res()),"METER_BINDING");});
run("meter before reservation rejected",()=>{const f=setup();ok(f.agent.reserve(req(8)));f.setFixtureClock(130);deny(f,()=>f.agent.settle(res(8)),"METER_BINDING");});
run("unknown meter rejected",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(130);deny(f,()=>f.agent.settle(res(1,{receipt:"demo-unknown"})),"RECEIPT_OR_ORDER");});
run("meter another job rejected",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(140);deny(f,()=>f.agent.settle(res(1,{receipt:"demo-meter-j2"})),"METER_BINDING");});
run("overcharge rejected",()=>{const f=setup();ok(f.agent.reserve(req(4,{units:11})));f.setFixtureClock(145);deny(f,()=>f.agent.settle(res(4)),"METER_BINDING");});
run("exact cap settlement",()=>{const f=setup();ok(f.agent.reserve(req(4,{units:12})));f.setFixtureClock(145);ok(f.agent.settle(res(4)));eq(f.inspect().unrestricted.spent,12);});
run("unaccepted job cannot debit",()=>{const f=setup(),d=f.bindAgent("demo-agent-d");ok(d.reserve(dq(6,10)));f.setFixtureClock(155);deny(f,()=>d.settle(res(6,{credential:"demo-agent-d"})),"METER_BINDING");});
run("caller cannot change meter amount or QA flag",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(130);deny(f,()=>f.agent.settle({...res(),units:1,accepted:true}),"REQUEST_FIELDS");});
run("accepted receipt cannot become no-charge refund",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(130);deny(f,()=>f.agent.refund(res()),"METER_BINDING");});
run("no-charge receipt cannot be charged",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(140);deny(f,()=>f.agent.settle(res(3)),"METER_BINDING");});
run("settle terminal receipt replay after fulfilled job",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(130);ok(f.agent.settle(res()));replay(f,()=>f.agent.settle(res()));deny(f,()=>f.agent.refund(res()),"METER_BINDING");});
run("wrong agent cannot settle others",()=>{const f=setup(),b=f.bindAgent("demo-agent-b");ok(f.agent.reserve(req()));f.setFixtureClock(130);deny(f,()=>b.settle(res(1,{credential:"demo-agent-b"})),"METER_BINDING");});
run("expiry blocks new settlement; hold remains",()=>{const f=setup();ok(f.agent.reserve(req()));f.setFixtureClock(180);deny(f,()=>f.agent.settle(res()),"EXPIRED");eq(f.inspect().unrestricted.held,10);});
run("revoke blocks both reserve and resolve",()=>{const f=setup();ok(f.agent.reserve(req()));ok(f.steward.revoke({tenant:"demo-mcap",credential:"demo-agent-a"}));f.setFixtureClock(130);deny(f,()=>f.agent.settle(res()),"REVOKED");deny(f,()=>f.agent.reserve(req(2)),"REVOKED");eq(f.inspect().unrestricted.spent,0);});
run("STOP blocks reserve settle and refund",()=>{const f=setup();ok(f.agent.reserve(req()));ok(f.agent.reserve(req(3,{units:5})));ok(f.steward.stop({tenant:"demo-mcap"}));f.setFixtureClock(140);deny(f,()=>f.agent.reserve(req(2)),"STOP");deny(f,()=>f.agent.settle(res()),"STOP");deny(f,()=>f.agent.refund(res(3)),"STOP");eq(f.inspect().unrestricted.spent,0);});
run("STOP works even with uncertain/rollback clock",()=>{const f=setup();f.setFixtureClock(NaN);ok(f.steward.stop({tenant:"demo-mcap"}));eq(f.inspect().state.audit[0].clockKnown,false);deny(f,()=>f.agent.reserve(req()),"STOP");});
run("revoke independent even with uncertain clock",()=>{const f=setup();f.setFixtureClock(0);ok(f.steward.revoke({tenant:"demo-mcap",credential:"demo-agent-a"}));f.setFixtureClock(110);deny(f,()=>f.agent.reserve(req()),"REVOKED");});
run("audit minimal snapshot detached",()=>{const f=setup();ok(f.agent.reserve(req()));let x=f.inspect();x.state.orders["demo-order-1"].reserved=0;x.state.audit.length=0;eq(f.inspect().unrestricted.held,10);eq(f.inspect().state.audit.length,1);});
run("agent cannot call stop revoke transfer fund or inspect",()=>{const f=setup();for(const k of ["stop","revoke","transfer","credit","inspect","setFixtureClock","withdraw","pay","mint"])eq(f.agent[k],undefined);eq(f.policy.realSpendAuthority,0);});
run("agent view only its scoped usage",()=>{const f=setup(),b=f.bindAgent("demo-agent-b");ok(f.agent.reserve(req()));eq(b.view({tenant:"demo-mcap",credential:"demo-agent-b"}).used,0);eq(f.agent.view({tenant:"demo-mcap",credential:"demo-agent-a"}).used,10);deny(f,()=>f.agent.view({tenant:"demo-mcap",credential:"demo-agent-b"}),"CREDENTIAL_BINDING");});
run("deterministic same event sequence",()=>{let a=setup(),b=setup();for(const f of [a,b]){ok(f.agent.reserve(req()));f.setFixtureClock(130);ok(f.agent.settle(res()));}eq(a.inspect(),b.inspect());});
run("cross tenant reserve denied",()=>{const a=setup(),b=setup("demo-other-nonprofit");deny(a,()=>a.agent.reserve(req(1,{tenant:"demo-other-nonprofit"})),"TENANT");deny(b,()=>b.agent.reserve(oq(1,{tenant:"demo-mcap"})),"TENANT");});
run("cross tenant credential denied",()=>{const a=setup(),b=setup("demo-other-nonprofit");deny(a,()=>a.agent.reserve(oq(1,{tenant:"demo-mcap"})),"CREDENTIAL_BINDING");deny(b,()=>b.agent.reserve(req(1,{tenant:"demo-other-nonprofit"})),"CREDENTIAL_BINDING");});
run("cross tenant inspect denied",()=>{const a=setup();deny(a,()=>a.agent.view({tenant:"demo-other-nonprofit",credential:"demo-agent-a"}),"TENANT");});
run("cross tenant settle denied",()=>{const a=setup();ok(a.agent.reserve(req()));a.setFixtureClock(130);deny(a,()=>a.agent.settle(res(1,{tenant:"demo-other-nonprofit"})),"TENANT");});
run("cross tenant refund denied",()=>{const a=setup();ok(a.agent.reserve(req(3)));a.setFixtureClock(140);deny(a,()=>a.agent.refund(res(3,{tenant:"demo-other-nonprofit"})),"TENANT");});
run("cross tenant steward revoke denied",()=>{const a=setup();deny(a,()=>a.steward.revoke({tenant:"demo-other-nonprofit",credential:"demo-other-agent"}),"TENANT");});
run("cross tenant steward STOP denied",()=>{const a=setup();deny(a,()=>a.steward.stop({tenant:"demo-other-nonprofit"}),"TENANT");});
run("identical job/order/receipt IDs separately scoped",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(a.agent.reserve(req()));ok(b.agent.reserve(oq(1)));a.setFixtureClock(130);b.setFixtureClock(130);ok(a.agent.settle(res()));ok(b.agent.settle(or(1)));eq(a.inspect().unrestricted.spent,6);eq(b.inspect().unrestricted.spent,6);eq(a.inspect().tenant,"demo-mcap");eq(b.inspect().tenant,"demo-other-nonprofit");});
run("tenant budget cannot borrow from other tenant",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(b.agent.reserve(oq(1,{units:12})));deny(b,()=>b.agent.reserve(oq(2,{units:1})),"CAP_OR_INVARIANT");eq(a.inspect().unrestricted.available,35);eq(b.inspect().restricted.held,0);});
run("tenant STOP isolated",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(a.steward.stop({tenant:"demo-mcap"}));deny(a,()=>a.agent.reserve(req()),"STOP");ok(b.agent.reserve(oq(1)));});
run("wrong tenant cannot bind credential in harness",()=>{const f=setup();let thrown=false;try{f.bindAgent("demo-other-agent");}catch{thrown=true;}check(thrown);});
run("unverified nonprofit cannot reserve or view",()=>{const u=setup("demo-unverified");deny(u,()=>u.agent.reserve(oq(1,{tenant:"demo-unverified"})),"NONPROFIT_UNVERIFIED");deny(u,()=>u.agent.view({tenant:"demo-unverified",credential:"demo-other-agent"}),"NONPROFIT_UNVERIFIED");eq(u.inspect().realSpendAuthority,0);});
run("no onboarding of unknown tenant",()=>{let thrown=false;try{setup("demo-invented-tenant");}catch{thrown=true;}check(thrown);});

run("self approval, allowance mutation and personal spend unavailable",()=>{const f=setup();for(const k of ["approve","grant","topUp","setBudget","approveScope"])eq(f.agent[k],undefined);check(Object.isFrozen(f.policy)&&Object.isFrozen(f.policy.credentials)&&Object.isFrozen(f.policy.credentials["demo-agent-a"]));deny(f,()=>f.agent.reserve(req(1,{category:"demo-personal-purpose"})),"SCOPE");});
run("per-credential burst limit and recovery",()=>{const f=setup();ok(f.agent.reserve(req(1,{units:1})));ok(f.agent.reserve(req(2,{units:1})));deny(f,()=>f.agent.reserve(req(3,{units:1})),"RATE_LIMIT");replay(f,()=>f.agent.reserve(req(1,{units:1})));f.setFixtureClock(120);ok(f.agent.reserve(req(3,{units:1})));});
run("rate namespace isolated by tenant",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(a.agent.reserve(req(1,{units:1})));ok(a.agent.reserve(req(2,{units:1})));deny(a,()=>a.agent.reserve(req(3,{units:1})),"RATE_LIMIT");ok(b.agent.reserve(oq(1,{units:1})));});
run("append-only sequence exactly one audit event per commit, zero per replay/HOLD",()=>{const f=setup();ok(f.agent.reserve(req()));replay(f,()=>f.agent.reserve(req()));f.setFixtureClock(130);ok(f.agent.settle(res()));replay(f,()=>f.agent.settle(res()));ok(f.agent.reserve(req(3,{units:4})));f.setFixtureClock(140);ok(f.agent.refund(res(3)));replay(f,()=>f.agent.refund(res(3)));ok(f.steward.stop({tenant:"demo-mcap"}));deny(f,()=>f.agent.reserve(req(2)),"STOP");eq(f.inspect().state.audit.map(e=>e.kind),["RESERVE","SETTLE","RESERVE","REFUND","STOP"]);eq(f.inspect().state.audit.map(e=>e.seq),[1,2,3,4,5]);});

const recon=(n=3,kw={})=>({tenant:"demo-mcap",order:"demo-order-"+n,receipt:"demo-recon-j"+n,...kw});
run("v2 arbitrary unmatchable order rejected before reservation",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{order:"demo-random-order"})),"CANONICAL_ORDER_OR_METER");eq(f.inspect().unrestricted.held,0);});
run("v2 swapped canonical order rejected",()=>{const f=setup();deny(f,()=>f.agent.reserve(req(1,{order:"demo-order-2"})),"CANONICAL_ORDER_OR_METER");});
run("v2 caller cannot override pinned expected meter field",()=>{const f=setup();deny(f,()=>f.agent.reserve({...req(),expectedMeter:"demo-meter-j2"}),"REQUEST_FIELDS");});
run("v2 expected meter stored in order readback",()=>{const f=setup();ok(f.agent.reserve(req()));eq(f.inspect().state.orders["demo-order-1"].expectedMeter,"demo-meter-j1");f.setFixtureClock(130);ok(f.agent.settle(res()));eq(f.inspect().state.orders["demo-order-1"].receipt,"demo-meter-j1");});
run("v2 valid pending REVIEW_HOLD reservation reconciled only after immutable closure",()=>{const f=setup(),d=f.bindAgent("demo-agent-d");ok(d.reserve(dq(6,10)));f.setFixtureClock(155);deny(f,()=>d.settle(res(6,{credential:"demo-agent-d"})),"METER_BINDING");deny(f,()=>f.steward.reconcileNoCharge(recon(6)),"RECONCILE_BINDING");f.setFixtureClock(170);ok(f.steward.reconcileNoCharge(recon(6)));eq(f.inspect().unrestricted.held,0);eq(f.inspect().unrestricted.spent,0);replay(f,()=>f.steward.reconcileNoCharge(recon(6)));});
run("v2 expired reservation no-charge release by steward only",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(180);deny(f,()=>f.agent.refund(res(3)),"EXPIRED");ok(f.steward.reconcileNoCharge(recon(3)));eq(f.inspect().unrestricted.held,0);replay(f,()=>f.steward.reconcileNoCharge(recon(3)));});
run("v2 STOP permits proven no-charge reconciliation but not new reservation",()=>{const f=setup();ok(f.agent.reserve(req(3)));ok(f.steward.stop({tenant:"demo-mcap"}));f.setFixtureClock(170);deny(f,()=>f.agent.refund(res(3)),"STOP");ok(f.steward.reconcileNoCharge(recon(3)));eq(f.inspect().demoNewReservationsStopped,true);eq(f.inspect().unrestricted.spent,0);deny(f,()=>f.agent.reserve(req(1)),"STOP");eq(f.inspect().state.audit.map(e=>e.kind),["RESERVE","STOP","RECONCILE_REFUND"]);});
run("v2 clock unknown blocks reconciliation, STOP still allowed",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(NaN);ok(f.steward.stop({tenant:"demo-mcap"}));deny(f,()=>f.steward.reconcileNoCharge(recon(3)),"RECONCILE_CLOCK");eq(f.inspect().unrestricted.held,10);});
run("v2 revoke leaves hold and independent no-charge closure releases",()=>{const f=setup();ok(f.agent.reserve(req(3)));ok(f.steward.revoke({tenant:"demo-mcap",credential:"demo-agent-a"}));f.setFixtureClock(170);deny(f,()=>f.agent.refund(res(3)),"REVOKED");ok(f.steward.reconcileNoCharge(recon(3)));eq(f.inspect().unrestricted.spent,0);});
run("v2 normal refund then distinct closure cannot refund again",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(140);ok(f.agent.refund(res(3)));f.setFixtureClock(170);deny(f,()=>f.steward.reconcileNoCharge(recon(3)),"TERMINAL_CONFLICT");eq(f.inspect().unrestricted.available,35);});
run("v2 reconcile first then agent refund cannot duplicate",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(170);ok(f.steward.reconcileNoCharge(recon(3)));deny(f,()=>f.agent.refund(res(3)),"TERMINAL_CONFLICT");eq(f.inspect().unrestricted.available,35);});
run("v2 stale pre-reservation meter requires separate independent closure",()=>{const f=setup();ok(f.agent.reserve(req(8)));f.setFixtureClock(130);deny(f,()=>f.agent.settle(res(8)),"METER_BINDING");deny(f,()=>f.steward.reconcileNoCharge(recon(8)),"RECONCILE_BINDING");f.setFixtureClock(175);ok(f.steward.reconcileNoCharge(recon(8)));eq(f.inspect().unrestricted.held,0);});
run("v2 unconfirmed or charge-bearing receipt cannot release",()=>{const f=setup();ok(f.agent.reserve(req(4,{units:11})));f.setFixtureClock(175);deny(f,()=>f.steward.reconcileNoCharge(recon(4)),"RECONCILE_INPUT");eq(f.inspect().unrestricted.held,11);eq(f.inspect().unrestricted.spent,0);});
run("v2 wrong order closure proof rejected",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(175);deny(f,()=>f.steward.reconcileNoCharge(recon(3,{receipt:"demo-recon-j8"})),"RECONCILE_BINDING");});
run("v2 caller cannot fabricate no-charge proof flag",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(160);deny(f,()=>f.steward.reconcileNoCharge({...recon(3),noCharge:true}),"RECONCILE_INPUT");});
run("v2 agent cannot self-grant or reconcile after STOP",()=>{const f=setup();eq(f.agent.reconcileNoCharge,undefined);eq(f.agent.grant,undefined);eq(f.agent.approve,undefined);ok(f.steward.stop({tenant:"demo-mcap"}));deny(f,()=>f.agent.reserve(req()),"STOP");});
run("v2 pool availability distinct from credential/project/vendor/global scope",()=>{const f=setup(),b=f.bindAgent("demo-agent-b");let a=f.agent.view({tenant:"demo-mcap",credential:"demo-agent-a"});eq([a.pool_available,a.scope_remaining,a.max_next_reserve],[35,16,12]);ok(f.agent.reserve(req(1,{units:12})));a=f.agent.view({tenant:"demo-mcap",credential:"demo-agent-a"});eq([a.pool_available,a.scope_remaining,a.max_next_reserve],[23,4,4]);let bv=b.view({tenant:"demo-mcap",credential:"demo-agent-b"});eq([bv.pool_available,bv.scope_remaining,bv.max_next_reserve],[23,10,10]);});
run("v2 rate remaining constrains next reserve separate from scope amount",()=>{const f=setup();ok(f.agent.reserve(req(1,{units:1})));ok(f.agent.reserve(req(2,{units:1})));let v=f.agent.view({tenant:"demo-mcap",credential:"demo-agent-a"});eq([v.pool_available,v.scope_remaining,v.rate_remaining,v.max_next_reserve],[33,14,0,0]);});
run("v2 two tenants canonical order namespace independently fenced",()=>{const a=setup(),b=setup("demo-other-nonprofit");deny(a,()=>a.agent.reserve(req(1,{order:"demo-random-order"})),"CANONICAL_ORDER_OR_METER");deny(b,()=>b.agent.reserve(oq(1,{order:"demo-random-order"})),"CANONICAL_ORDER_OR_METER");ok(a.agent.reserve(req()));ok(b.agent.reserve(oq(1)));a.setFixtureClock(130);b.setFixtureClock(130);ok(a.agent.settle(res()));ok(b.agent.settle(or(1)));eq(a.inspect().unrestricted.spent,6);eq(b.inspect().unrestricted.spent,6);});
run("v2 cross-tenant reconciliation denied",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(a.agent.reserve(req(3)));a.setFixtureClock(170);b.setFixtureClock(170);deny(a,()=>a.steward.reconcileNoCharge(recon(3,{tenant:"demo-other-nonprofit"})),"TENANT");deny(b,()=>b.steward.reconcileNoCharge(recon(3)),"TENANT");});
run("v2 independent tenant closure receipt namespace",()=>{const a=setup(),b=setup("demo-other-nonprofit");ok(a.agent.reserve(req(3)));ok(b.agent.reserve(oq(3)));a.setFixtureClock(170);b.setFixtureClock(170);ok(a.steward.reconcileNoCharge(recon(3)));ok(b.steward.reconcileNoCharge(recon(3,{tenant:"demo-other-nonprofit"})));eq(a.inspect().unrestricted.held,0);eq(b.inspect().unrestricted.held,0);});
run("v2 terminal reconciliation audit exactly once",()=>{const f=setup();ok(f.agent.reserve(req(3)));f.setFixtureClock(170);ok(f.steward.reconcileNoCharge(recon(3)));replay(f,()=>f.steward.reconcileNoCharge(recon(3)));eq(f.inspect().state.audit.map(x=>x.kind),["RESERVE","RECONCILE_REFUND"]);});
const f=setup(),other=setup("demo-other-nonprofit");
ok(f.agent.reserve(req()));f.setFixtureClock(130);ok(f.agent.settle(res()));
ok(f.agent.reserve(req(3,{units:5})));f.setFixtureClock(140);ok(f.agent.refund(res(3)));replay(f,()=>f.agent.refund(res(3)));
ok(other.agent.reserve(oq(1,{units:4})));other.setFixtureClock(130);deny(other,()=>other.agent.settle(or(1)),"METER_BINDING");
const example={tenantA:f.inspect(),tenantB:other.inspect()};
return {pass:checks.filter(x=>x.pass).length,total:checks.length,failed:checks.filter(x=>!x.pass),checks,example,realSpendAuthority:0,externalActions:0,liveAdoption:false};

})();
console.log(JSON.stringify(result,null,2));