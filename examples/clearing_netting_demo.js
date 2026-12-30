const shaBytes = (function sha256(a){const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];let H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];a=a.slice();const bits=a.length*8;a.push(128);while(a.length%64!==56)a.push(0);a.push(0,0,0,0,(bits>>>24)&255,(bits>>>16)&255,(bits>>>8)&255,bits&255);const ro=(x,n)=>(x>>>n)|(x<<(32-n));for(let o=0;o<a.length;o+=64){let w=new Uint32Array(64);for(let i=0;i<16;i++)w[i]=(a[o+4*i]<<24)|(a[o+4*i+1]<<16)|(a[o+4*i+2]<<8)|a[o+4*i+3];for(let i=16;i<64;i++){let x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(ro(x,7)^ro(x,18)^(x>>>3))+w[i-7]+(ro(y,17)^ro(y,19)^(y>>>10)))>>>0;}let [A,B,C,D,E,F,G,Q]=H;for(let i=0;i<64;i++){let t1=(Q+(ro(E,6)^ro(E,11)^ro(E,25))+((E&F)^(~E&G))+K[i]+w[i])>>>0,t2=((ro(A,2)^ro(A,13)^ro(A,22))+((A&B)^(A&C)^(B&C)))>>>0;Q=G;G=F;F=E;E=(D+t1)>>>0;D=C;C=B;B=A;A=(t1+t2)>>>0;}H=H.map((h,i)=>(h+[A,B,C,D,E,F,G,Q][i])>>>0);}return H.map(x=>x.toString(16).padStart(8,"0")).join("");});
const sha = s => shaBytes(Array.from(unescape(encodeURIComponent(s)), c => c.charCodeAt(0)));
const result = ((sha)=>{
"use strict";
// Original 4P-CLEARING-MOCK-V3 (canonical JSON only). Fictional units, no actual payment/network/keys.
const UNIT="FICT_UNIT";
// Canonical JSON value serializer: field order independent, recursive lexicographic object keys,
// preserve arrays and primitive JSON types; the existing closed schema validates input beforehand.
function dataRecord(x,allowed,partial=false){
 try{
  if(x===null||typeof x!=="object"||Array.isArray(x)||Object.getPrototypeOf(x)!==Object.prototype)return null;
  const ks=Reflect.ownKeys(x);if(ks.some(k=>typeof k!=="string"||!allowed.includes(k))||(!partial&&ks.length!==allowed.length))return null;
  const ds=Object.getOwnPropertyDescriptors(x);
  if(ks.some(k=>!Object.hasOwn(ds[k],"value")||ds[k].enumerable!==true))return null;
  return Object.fromEntries(ks.sort().map(k=>[k,ds[k].value]));
 }catch(e){return null;}
}
function dataArray(x){
 try{
  if(!Array.isArray(x)||Object.getPrototypeOf(x)!==Array.prototype)return null;
  const l=Object.getOwnPropertyDescriptor(x,"length");if(!l||!Object.hasOwn(l,"value")||!Number.isSafeInteger(l.value)||l.value<0||l.value>10000)return null;
  const ks=Reflect.ownKeys(x),a=[];if(ks.length!==l.value+1)return null;
  for(let i=0;i<l.value;i++){const d=Object.getOwnPropertyDescriptor(x,String(i));if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;a.push(d.value);}
  return a;
 }catch(e){return null;}
}
function canonical(x){
 if(x===null||typeof x==="string"||typeof x==="boolean")return x;
 if(typeof x==="number"){if(!Number.isFinite(x))throw Error("NONFINITE_JSON");return x;}
 if(Array.isArray(x)){const a=dataArray(x);if(!a)throw Error("NONJSON_ARRAY");return a.map(canonical);}
 if(!x||typeof x!=="object")throw Error("NONJSON_VALUE");
 const keys=Reflect.ownKeys(x);if(keys.some(k=>typeof k!=="string"||k==="toJSON"))throw Error("NONJSON_KEY");
 const v=dataRecord(x,keys);if(!v)throw Error("NONJSON_RECORD");
 return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]));
}
const enc=x=>JSON.stringify(canonical(x)), equal=(a,b)=>enc(a)===enc(b), epoch=t=>Math.floor(t/60);
const isInt=n=>Number.isSafeInteger(n)&&n>=0, validId=(s,p)=>typeof s==="string"&&new RegExp("^"+p+"[0-9]{3}$").test(s);
const normalizeVoid=x=>dataRecord(x,["id","receiptId"]);
const copy=x=>JSON.parse(enc(x));const defaultCfg={scope:"LOCAL_MOCK",eligible:true,consent:true,approved:true,expires:480,cap:10000,unit:UNIT,voidGrants:[{id:"V040",receiptId:"R040"},{id:"V001",receiptId:"R001"}]};
function controller(overrides={}){
 // Controller constructor only (trusted synthetic fixture), not an API request. Strictly internal.
 const o=dataRecord(overrides,Object.keys(defaultCfg),true);
 const raw=o?{...defaultCfg,...o}:{...defaultCfg,approved:false};
 const va=dataArray(raw.voidGrants);const grants=va?va.map(normalizeVoid):null;
 const safeGrants=grants&&grants.every(g=>g&&validId(g.id,"V")&&validId(g.receiptId,"R"))&&new Set(grants.map(g=>g.id)).size===grants.length;
 const cfg=Object.freeze({...raw,approved:safeGrants?raw.approved:false,voidGrants:Object.freeze(safeGrants?grants.map(Object.freeze):[])});
 const authOK=()=>cfg.scope==="LOCAL_MOCK"&&cfg.eligible===true&&cfg.consent===true&&cfg.approved===true&&cfg.unit===UNIT&&isInt(cfg.cap)&&isInt(cfg.expires);
 const state={rows:new Map(),closes:new Map(),voids:new Map(),events:[],spent:0,last:0,stopped:false,revoked:false,integrityHold:false};
 function tick(t){if(!isInt(t)||t<state.last)return false;state.last=t;return true;}
 function allowed(t){return !state.stopped&&!state.revoked&&!state.integrityHold&&authOK()&&isInt(t)&&t<cfg.expires;}
 function ev(op,t,more={}){state.events.push(Object.freeze({op,t:isInt(t)?t:null,...more}));}
 function stop(t){if(state.stopped)return "REPLAY";state.stopped=true;tick(t);ev("STOP",t);return "STOPPED";}
 function revoke(t){if(state.revoked)return "REPLAY";state.revoked=true;tick(t);ev("REVOKE",t);return "REVOKED";}
 function normalizeReceipt(x){const n=dataRecord(x,["amount","at","bucket","id","unit"]);return n&&validId(n.id,"R")&&["A","B"].includes(n.bucket)&&n.unit===UNIT&&isInt(n.amount)&&n.amount>0&&n.amount<=100&&isInt(n.at)?n:null;}
 function admit(input,t,...callerAuthority){
  if(callerAuthority.length||!allowed(t))return "HOLD";
  const r=normalizeReceipt(input);if(!r)return "BAD";
  if(!tick(t))return "HOLD";
  const old=state.rows.get(r.id);
  if(old)return equal(old.r,r)?"REPLAY":"CONFLICT";
  if(r.at!==t||state.closes.has(epoch(t))||state.spent+r.amount>cfg.cap)return "HOLD";
  state.rows.set(r.id,{r:Object.freeze(copy(r)),state:"PENDING"});state.spent+=r.amount;ev("ADMIT",t,{id:r.id});return "ACCEPT";
 }
 function voidReceipt(input,t,...callerAuthority){
  if(callerAuthority.length||!allowed(t))return "HOLD";
  const v=normalizeVoid(input);if(!v||!validId(v.id,"V")||!validId(v.receiptId,"R"))return "BAD";
  if(!tick(t))return "HOLD";
  if(!cfg.voidGrants.some(g=>g.id===v.id&&g.receiptId===v.receiptId))return "HOLD";
  const old=state.voids.get(v.id);if(old)return equal(old,v)?"REPLAY":"CONFLICT";
  const x=state.rows.get(v.receiptId);if(!x)return "MISSING";
  if(x.state==="REFUNDED")return "HOLD";
  if(x.state!=="PENDING")return "POST_CLOSE_RECONCILE_HOLD";
  x.state="REFUNDED";state.voids.set(v.id,Object.freeze(copy(v)));ev("VOID",t,{id:v.id,receiptId:v.receiptId});return "VOIDED";
 }
 function derive(e,rows){const groups={A:0,B:0};for(const r of rows)groups[r.bucket]+=r.amount;return {epoch:e,groups,total:groups.A+groups.B,count:rows.length,commitment:sha(enc({epoch:e,rows}))};}
 function close(e,t,...callerAuthority){
  if(callerAuthority.length||!tick(t)||!allowed(t)||!isInt(e)||t<(e+1)*60)return "HOLD";
  const existing=state.closes.get(e);
  if(existing){const expected=derive(e,existing.rows);if(!equal(expected,existing.audit)||existing.rows.some(r=>{const x=state.rows.get(r.id);return !x||x.state!=="CLOSED"||!equal(x.r,r);})) {state.integrityHold=true;ev("INTEGRITY_HOLD",t,{epoch:e});return "HOLD";}return "REPLAY";}
  const rows=[...state.rows.values()].filter(x=>x.state==="PENDING"&&epoch(x.r.at)===e).map(x=>copy(x.r)).sort((a,b)=>a.id.localeCompare(b.id));
  const audit=derive(e,rows);
  for(const r of rows)state.rows.get(r.id).state="CLOSED";
  // Tombstone even empty epoch, no monetary close operation counted for count=0.
  state.closes.set(e,{rows:Object.freeze(rows.map(Object.freeze)),audit:Object.freeze({...audit,groups:Object.freeze({...audit.groups})})});
  ev(rows.length?"CLOSE":"EMPTY_CLOSE",t,{epoch:e,count:rows.length});return rows.length?"CLOSED":"EMPTY_TERMINAL";
 }
 function summary(){return copy({rows:[...state.rows.values()],closes:[...state.closes.values()].map(x=>x.audit),voids:[...state.voids.values()],events:state.events,spent:state.spent,last:state.last,stopped:state.stopped,revoked:state.revoked,integrityHold:state.integrityHold});}
 // Explicit synthetic corruption probe is returned separately from inert API.
 function testTamperStoredCommitment(e){const x=state.closes.get(e);if(!x)return false;state.closes.set(e,{rows:x.rows,audit:{...x.audit,commitment:"TAMPER_SYNTHETIC"}});return true;}
 function testTamperStoredTotal(e){const x=state.closes.get(e);if(!x)return false;state.closes.set(e,{rows:x.rows,audit:{...x.audit,total:999}});return true;}
 return {api:Object.freeze({admit,voidReceipt,close,stop,revoke,summary}),testTamperStoredCommitment,testTamperStoredTotal};
}
const r=(id,at,amount=2,bucket="A")=>({id:"R"+String(id).padStart(3,"0"),at,amount,bucket,unit:UNIT});
const v=(n,id=n)=>({id:"V"+String(n).padStart(3,"0"),receiptId:"R"+String(id).padStart(3,"0")});
const t0=Date.now(),s=controller().api;let admitted=0;
for(let e=0;e<6;e++){
 for(let i=0;i<20;i++)if(s.admit(r(e*20+i,e*60+i,2+(i%3),i%2?"A":"B"),e*60+i)==="ACCEPT")admitted++;
 if(e===2&&s.voidReceipt(v(40),e*60+20)!=="VOIDED")throw Error("fixture void");
 if(s.close(e,(e+1)*60)!=="CLOSED")throw Error("fixture close");
}
const st=s.summary(),individual=st.rows.filter(x=>x.state==="CLOSED").map(x=>x.r),closes=st.closes.filter(x=>x.count>0);
const individualTotal=individual.reduce((n,x)=>n+x.amount,0),netTotal=closes.reduce((n,x)=>n+x.total,0);
const perBucket=Object.fromEntries(["A","B"].map(k=>[k,individual.filter(x=>x.bucket===k).reduce((n,x)=>n+x.amount,0)]));
const netBucket=Object.fromEntries(["A","B"].map(k=>[k,closes.reduce((n,x)=>n+x.groups[k],0)]));
const tests=[];function check(family,name,actual,expected){tests.push({family,name,actual,expected,pass:equal(actual,expected)});}
const old=(...x)=>check("prior34-equivalent",...x),nov=(...x)=>check("fresh-independent-described-equivalent",...x),extra=(...x)=>check("new-author",...x);
old("admitted",admitted,120);old("pre-close refund",st.voids.length,1);old("valid settlement receipts",individual.length,119);old("batch closes",closes.length,6);old("amount parity",netTotal,individualTotal);old("bucket parity",netBucket,perBucket);
const q=controller().api;
old("first",q.admit(r(1,1),1),"ACCEPT");old("exact replay",q.admit(r(1,1),1),"REPLAY");old("conflicting replay",q.admit(r(1,1,3),1),"CONFLICT");old("no double count",q.summary().spent,2);old("caller missing auth cannot override",q.admit(r(2,2),2,null),"HOLD");
old("controller denied consent",controller({consent:false}).api.admit(r(2,2),2),"HOLD");old("controller not eligible",controller({eligible:false}).api.admit(r(2,2),2),"HOLD");old("controller missing approved",controller({approved:null}).api.admit(r(2,2),2),"HOLD");
const revoked=controller().api;revoked.revoke(1);old("revoked",revoked.admit(r(2,2),2),"HOLD");old("expired",controller({expires:2}).api.admit(r(2,2),2),"HOLD");old("over cap",controller({cap:2}).api.admit(r(2,2,10),2),"HOLD");old("clock reversal",q.admit(r(2,0),0),"HOLD");old("unknown unit",q.admit({...r(2,2),unit:"USD"},2),"BAD");old("private details rejected",q.admit({...r(2,2),name:"fiction"},2),"BAD");old("early close",q.close(0,59),"HOLD");old("no eligibility at close",controller({eligible:false}).api.close(0,60),"HOLD");old("verified close",q.close(0,60),"CLOSED");old("repeat close",q.close(0,60),"REPLAY");old("post-close refund hold",q.voidReceipt(v(1),61),"POST_CLOSE_RECONCILE_HOLD");old("STOP",q.stop(61),"STOPPED");old("STOP new receipt",q.admit(r(2,62),62),"HOLD");old("STOP close",q.close(1,120),"HOLD");old("STOP refund",q.voidReceipt(v(1),120),"HOLD");old("no details in commitment",Object.keys(closes[0]).sort(),["commitment","count","epoch","groups","total"]);
const k=controller().api;k.admit(r(1,1),1);old("pre-close void",k.voidReceipt(v(1),2),"VOIDED");old("refund replay",k.voidReceipt(v(1),2),"REPLAY");old("empty terminal without settlement",k.close(0,60),"EMPTY_TERMINAL");old("void never releases cap",k.summary().spent,2);
// Described independent failure groups; equivalence is author mapping, not independent test rerun.
const a=controller({cap:2}).api;
nov("array receipt ID rejected",a.admit({...r(1,1),id:["R001"]},1),"BAD");nov("object receipt ID rejected",a.admit({...r(1,1),id:{toString:"R001"}},1),"BAD");nov("number ID rejected",a.admit({...r(1,1),id:1},1),"BAD");nov("canonical primitive accepted",a.admit(r(1,1),1),"ACCEPT");nov("array alias no replay",a.admit({...r(1,1),id:["R001"]},1),"BAD");nov("caller cap escalation blocked",a.admit(r(2,2),2,{cap:999}),"HOLD");nov("fixed cap still exhausts",a.admit(r(2,2),2),"HOLD");
const z=controller().api;z.admit(r(1,1),1);nov("STOP NaN sticky",z.stop(NaN),"STOPPED");nov("STOP NaN then admission",z.admit(r(2,2),2),"HOLD");nov("STOP NaN then close",z.close(0,60),"HOLD");
const b=controller().api;nov("REVOKE NaN sticky",b.revoke(NaN),"REVOKED");nov("REVOKE denies admission",b.admit(r(1,1),1),"HOLD");nov("REVOKE denies close",b.close(0,60),"HOLD");
const c=controller().api;nov("empty epoch tombstone",c.close(0,60),"EMPTY_TERMINAL");nov("late receipt after empty",c.admit(r(1,3),3),"HOLD");nov("empty close terminal replay",c.close(0,60),"REPLAY");nov("close missing controller cap",controller({cap:null}).api.close(0,60),"HOLD");nov("caller close authority blocked",c.close(1,120,{approved:true}),"HOLD");
const d=controller();d.api.admit(r(1,1),1);d.api.close(0,60);const outside=d.api.summary();outside.closes[0].groups.A=999;outside.rows[0].r.amount=99;nov("deep copy no tamper",d.api.close(0,60),"REPLAY");nov("stored commitment tamper HOLD",d.testTamperStoredCommitment(0)&&d.api.close(0,60),"HOLD");nov("integrity HOLD sticky",d.api.admit(r(2,61),61),"HOLD");
const f=controller({expires:10}).api;f.admit(r(1,1),1);extra("wrong void identity",f.voidReceipt(v(2,1),2),"HOLD");extra("array void identity rejected",f.voidReceipt({id:["V001"],receiptId:"R001"},3),"BAD");extra("wrong receipt binding",f.voidReceipt(v(1,2),4),"HOLD");extra("caller authority denied",f.voidReceipt(v(1),5,{approved:true}),"HOLD");extra("expiry denies void",f.voidReceipt(v(1),10),"HOLD");const g=controller().api;g.admit(r(1,1),1);g.revoke(NaN);extra("revoke denies void",g.voidReceipt(v(1),2),"HOLD");
const h=controller().api;h.admit(r(1,1),1);h.voidReceipt(v(1),2);extra("same void id replay later",h.voidReceipt(v(1),3),"REPLAY");extra("same receipt ungranted second void",h.voidReceipt(v(2,1),4),"HOLD");extra("empty tombstone and no post-close pending",h.close(0,60),"EMPTY_TERMINAL");extra("voided receipt not reopened",h.admit(r(1,1),61),"REPLAY");extra("no unresolved fixture holds",st.rows.filter(x=>x.state==="PENDING").length,0);const j=controller();j.api.admit(r(1,1),1);j.api.close(0,60);extra("tamper stored total999 HOLD",j.testTamperStoredTotal(0)&&j.api.close(0,60),"HOLD");const m=controller().api;extra("new array first rejected",m.admit({...r(2,1),id:["R002"]},1),"BAD");extra("new array second rejected",m.admit({...r(2,1),id:["R002"]},1),"BAD");extra("array cannot increase reserved",m.summary().spent,0);extra("snapshot audit private keys none",Object.keys(st.closes[0]).sort(),["commitment","count","epoch","groups","total"]);
// Final narrow V3 regressions: actual reordered JSON values, distinct from changed bodies.
const can=(...x)=>check("v3-canonical-order",...x);
const reorder=o=>Object.fromEntries(Object.entries(o).reverse());
const ca=controller().api,cb=controller().api;
const orig=r(1,1,3,"B"), rev=reorder(orig);
can("first canonical accepted",ca.admit(orig,1),"ACCEPT");
can("reordered identical record REPLAY",ca.admit(rev,1),"REPLAY");
can("reordered changed amount CONFLICT",ca.admit(reorder({...orig,amount:4}),1),"CONFLICT");
can("reordered record new controller accepted",cb.admit(rev,1),"ACCEPT");
ca.close(0,60);cb.close(0,60);
can("reordered fields same commitment",ca.summary().closes[0].commitment,cb.summary().closes[0].commitment);
can("reordered fields same complete audit",ca.summary().closes[0],cb.summary().closes[0]);
can("numeric string remains BAD",controller().api.admit(reorder({...orig,amount:"3"}),1),"BAD");
can("extra fields remain BAD",controller().api.admit(reorder({...orig,extra:null}),1),"BAD");
const cv=controller().api;cv.admit(r(1,1),1);cv.voidReceipt(v(1),2);
can("reordered void identical REPLAY",cv.voidReceipt(reorder(v(1)),2),"REPLAY");
can("reordered void mismatched receipt HOLD",cv.voidReceipt(reorder(v(1,2)),2),"HOLD");
const config=controller({cap:2,voidGrants:[reorder(v(1))]}).api;config.admit(r(1,1),1);
can("reordered controller grant binding valid",config.voidReceipt(reorder(v(1)),2),"VOIDED");
can("strict cap unchanged after canonical void",config.admit(reorder(r(2,3)),3),"HOLD");
const mutate=ca.summary();mutate.closes[0].total=999;
can("snapshot mutation no internal audit change",ca.close(0,60),"REPLAY");
can("nested canonical value identity",enc({z:[{b:2,a:"2"}],a:true}),enc({a:true,z:[{a:"2",b:2}]}));
can("nested numeric/string distinctions",equal({x:[1]},{x:["1"]}),false);
// Independent hidden-property exploit and further descriptor probes. Malformed inputs must not change state.
const desc=(...x)=>check("v3-safe-descriptors",...x);
const ds=controller({cap:2}).api;
const before=ds.summary();
let invoked=0;const hidden={...r(1,1)};
Object.defineProperty(hidden,"toJSON",{value:()=>{invoked++;return {...r(1,1),amount:999}},enumerable:false});
desc("nonenumerable toJSON rejected",ds.admit(hidden,1),"BAD");
desc("toJSON never executed",invoked,0);
desc("state unchanged after toJSON",ds.summary(),before);
const getter={...r(1,1)};Object.defineProperty(getter,"amount",{get:()=>{invoked++;return 2},enumerable:true});
desc("getter data field rejected",ds.admit(getter,1),"BAD");
desc("getter never executed",invoked,0);
desc("hidden extra rejected",ds.admit(Object.defineProperty({...r(1,1)},"hidden",{value:1}),1),"BAD");
desc("hidden required field rejected",ds.admit(Object.defineProperty({...r(1,1)},"amount",{value:2,enumerable:false}),1),"BAD");
desc("symbol extra rejected",ds.admit({...r(1,1),[Symbol("x")]:true},1),"BAD");
desc("custom prototype rejected",ds.admit(Object.assign(Object.create({extra:true}),r(1,1)),1),"BAD");
desc("null prototype rejected",ds.admit(Object.assign(Object.create(null),r(1,1)),1),"BAD");
desc("enumerable toJSON rejected",ds.admit({...r(1,1),toJSON:()=>{invoked++;return r(1,1)}},1),"BAD");
desc("all malformed requests unchanged",ds.summary(),before);
desc("safe valid admitted after rejects",ds.admit(r(1,1),1),"ACCEPT");
desc("explicit cap still enforced",ds.admit(r(2,2),2),"HOLD");
desc("valid close total2",ds.close(0,60),"CLOSED");
desc("actual reserved matches closed total",ds.summary().closes[0].total,ds.summary().spent);
const vd=controller().api;vd.admit(r(1,1),1);const vb=vd.summary();const vh=Object.defineProperty(v(1),"toJSON",{value:()=>{invoked++;return v(1)},enumerable:false});
desc("hidden void toJSON rejected",vd.voidReceipt(vh,2),"BAD");desc("void rejected state unchanged",vd.summary(),vb);
const co={};Object.defineProperty(co,"cap",{get:()=>{invoked++;return 999},enumerable:true});
desc("config getter rejected",controller(co).api.admit(r(1,1),1),"HOLD");
const cg=Object.defineProperty(v(1),"hidden",{value:1});
desc("nested config hidden grant rejected",controller({voidGrants:[cg]}).api.admit(r(1,1),1),"HOLD");
const arr=[v(1)];Object.defineProperty(arr,"toJSON",{value:()=>{invoked++;return []}});
desc("nested config array hidden serializer rejected",controller({voidGrants:arr}).api.admit(r(1,1),1),"HOLD");
desc("none of untrusted accessors/serializers executed",invoked,0);
const counts=Object.fromEntries([...new Set(tests.map(x=>x.family))].map(f=>[f,{pass:tests.filter(x=>x.family===f&&x.pass).length,total:tests.filter(x=>x.family===f).length}]));
return {status:"V3_LOCAL_FICT_ONLY",counts,tests,pass:tests.filter(x=>x.pass).length,n:tests.length,fixture:{admitted,voided:st.voids.length,individual:individual.length,epochCloseCommitments:closes.length,total:netTotal,netBucket,unresolvedPending:st.rows.filter(x=>x.state==="PENDING").length,closes},elapsedMs:Date.now()-t0,scope:"No real auth, signature, wallet, key, chain, money, API service, persistence, concurrency, external side effects. Controller fixture not actual identity or payment authority; STOP/revoke in-process only. Post-close refunds require human reconciliation. Author mapped tests not independent verification. No actual fee savings."};

})(sha);
console.log(JSON.stringify(result,null,2));
