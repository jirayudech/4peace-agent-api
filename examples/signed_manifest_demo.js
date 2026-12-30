"use strict";
const C=require("node:crypto");
// Synthetic only. Ephemeral keys never exported, logged, stored or reused.
const sha=x=>C.createHash("sha256").update(x).digest("hex");
const ids=["release","audit","steward"],roles={release:"builder",audit:"reviewer",steward:"custodian"};
const pairs=Object.fromEntries(ids.map(id=>[id,C.generateKeyPairSync("ed25519")]));
const pub=Object.freeze(Object.fromEntries(ids.map(id=>[id,pairs[id].publicKey])));
const rogue=C.generateKeyPairSync("ed25519");
const plain=(x,k,partial=false)=>{try{if(x===null||typeof x!=="object"||Array.isArray(x)||Object.getPrototypeOf(x)!==Object.prototype)return null;const ks=Reflect.ownKeys(x);if(ks.some(s=>typeof s!=="string"||!k.includes(s))||(!partial&&ks.length!==k.length))return null;const out={};for(const key of k){if(!ks.includes(key))continue;const d=Object.getOwnPropertyDescriptor(x,key);if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;Object.defineProperty(out,key,{value:d.value,enumerable:true,writable:true,configurable:true});}return out}catch{return null}};
const dense=(x,min,max)=>{try{if(!Array.isArray(x)||Object.getPrototypeOf(x)!==Array.prototype)return null;const l=Object.getOwnPropertyDescriptor(x,"length");if(!l||!Number.isSafeInteger(l.value)||l.value<min||l.value>max||Reflect.ownKeys(x).length!==l.value+1)return null;const a=[];for(let i=0;i<l.value;i++){const d=Object.getOwnPropertyDescriptor(x,String(i));if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;a.push(d.value)}return a}catch{return null}};
const isInt=n=>Number.isSafeInteger(n)&&n>=0;
const hx=s=>typeof s==="string"&&/^[0-9a-f]{64}$/.test(s);
const fixture=Object.freeze({alpha:Object.freeze(Array.from(Buffer.from("fictional hello"))),beta:Object.freeze([0,1,2,127,128,254,255])});
const assets=Object.keys(fixture).sort().map(id=>({id,size:fixture[id].length,sha256:sha(Buffer.from(fixture[id]))}));
const base={schema:1,project:"SYNTHETIC-4P",tenant:"charity-fixture",version:2,issued:100,expiry:160,assets};
function manifest(x){const m=plain(x,["schema","project","tenant","version","issued","expiry","assets"]);if(!m||m.schema!==1||typeof m.project!=="string"||!/^[A-Z0-9-]{1,32}$/.test(m.project)||typeof m.tenant!=="string"||!/^[a-z0-9-]{1,32}$/.test(m.tenant)||!isInt(m.version)||m.version<1||!isInt(m.issued)||!isInt(m.expiry)||m.expiry<=m.issued||m.expiry-m.issued>60)return null;const ls=dense(m.assets,1,8);if(!ls)return null;let prev="",a=[];for(const x of ls){const y=plain(x,["id","size","sha256"]);if(!y||typeof y.id!=="string"||!/^[a-z][a-z0-9_-]{0,31}$/.test(y.id)||y.id<=prev||!isInt(y.size)||y.size<1||y.size>1024||!hx(y.sha256))return null;prev=y.id;a.push(y)}return {schema:m.schema,project:m.project,tenant:m.tenant,version:m.version,issued:m.issued,expiry:m.expiry,assets:a}}
const bytes=m=>Buffer.from(JSON.stringify(m),"utf8");
function sign(m,id,key=pairs[id].privateKey){const n=manifest(m);if(!n)throw Error("synthetic test author invalid manifest");return {id,role:roles[id],sig:C.sign(null,bytes(n),key).toString("base64")}}
const signed=(m=base,signers=["release","audit"])=>({manifest:m,signatures:signers.map(id=>sign(m,id))});
const sigBytes=s=>{if(typeof s!=="string"||!/^[A-Za-z0-9+/]{86}==$/.test(s))return null;const b=Buffer.from(s,"base64");return b.length===64&&b.toString("base64")===s?b:null};
const clone=x=>JSON.parse(JSON.stringify(x)); // trusted fixture manipulation only
function controller({pin=2,clock=120,unknownClock=false}={}){
 // Only synthetic controller-owned state changes, not caller supplied authorization.
 let time=unknownClock?null:clock,last=0,version=1,stopped=false,revoked=new Set();
 const refuse=reason=>({ok:false,reason,files:null});
 function advance(t){time=t} // test-only trusted clock setter, not part of preflight input
 function stop(){stopped=true}
 function revoke(id){if(ids.includes(id))revoked.add(id)}
 function preflight(raw,rawFiles){
  if(stopped)return refuse("STOP");
  if(!isInt(time)||time<last)return refuse("CLOCK_UNKNOWN_OR_ROLLBACK");
  last=time; // controller-observed valid time only; includes denied or expired requests
  const env=plain(raw,["manifest","signatures"]);if(!env)return refuse("MALFORMED_ENVELOPE");
  const m=manifest(env.manifest);if(!m)return refuse("MALFORMED_MANIFEST");
  const ss=dense(env.signatures,2,3);if(!ss)return refuse("THRESHOLD_OR_MALFORMED");
  const seen=new Set(),roleSeen=new Set();
  for(const x of ss){const s=plain(x,["id","role","sig"]);if(!s||typeof s.id!=="string"||!ids.includes(s.id)||seen.has(s.id)||s.role!==roles[s.id]||roleSeen.has(s.role)||revoked.has(s.id))return refuse("SIGNER_DENIED_OR_DUPLICATE");
   const b=sigBytes(s.sig);if(!b||!C.verify(null,bytes(m),pub[s.id],b))return refuse("SIGNATURE_INVALID");
   seen.add(s.id);roleSeen.add(s.role);
  }
  if(seen.size<2||roleSeen.size<2)return refuse("THRESHOLD");
  // Signatures authenticate bytes, not purpose/authority; policy enforced separately.
  if(m.project!==base.project||m.tenant!==base.tenant)return refuse("PROJECT_TENANT");
  if(m.version!==pin||m.version<version)return refuse("PIN_OR_ROLLBACK");
  if(m.version===version)return refuse("REPLAY");
  if(time<m.issued||time>=m.expiry)return refuse("FREEZE_OR_EXPIRY");
  // The controller clock high-water mark was advanced before any parsing.
  const data=plain(rawFiles,m.assets.map(x=>x.id));if(!data)return refuse("FILES_MALFORMED");
  const stage={};
  for(const a of m.assets){const b=dense(data[a.id],a.size,a.size);if(!b||!b.every(x=>typeof x==="number"&&Number.isInteger(x)&&x>=0&&x<=255)||sha(Buffer.from(b))!==a.sha256)return refuse("ASSET_MISMATCH");stage[a.id]=b;}
  for(const a of m.assets)if(sha(Buffer.from(stage[a.id]))!==a.sha256)return refuse("FINAL_HASH_MISMATCH");
  version=m.version;
  return {ok:true,reason:"SYNTHETIC_VERIFIED",version,manifestSHA256:sha(bytes(m)),files:stage};
 }
 return {preflight,advance,stop,revoke,state:()=>({last,version,stopped,revoked:[...revoked]})}
}
const tests=[];let called=0;function check(name,fn){let pass=false;try{pass=fn()===true}catch{}tests.push({name,pass});}
const ok=(c,e=signed(),f=fixture)=>c.preflight(e,f).ok===true;
const hold=(c,e=signed(),f=fixture)=>{const r=c.preflight(e,f);return r.ok===false&&r.files===null};
const alt=(fn)=>{const m=clone(base);fn(m);return m};
const t0=process.hrtime.bigint();
check("2 of 3 valid roles exact files",()=>{const r=controller().preflight(signed(),fixture);return r.ok&&r.version===2&&JSON.stringify(r.files)===JSON.stringify(fixture)});
check("alternate valid pair",()=>ok(controller(),signed(base,["audit","steward"])));
check("3 distinct valid roles",()=>ok(controller(),signed(base,ids)));
check("one signer denied",()=>hold(controller(),signed(base,["release"])));
check("zero signer denied",()=>hold(controller(),signed(base,[])));
check("duplicate signer denied",()=>{const e=signed();e.signatures[1]=e.signatures[0];return hold(controller(),e)});
check("role mislabel denied",()=>{const e=signed();e.signatures[1].role="builder";return hold(controller(),e)});
check("unknown signer denied",()=>{const e=signed();e.signatures[1].id="unknown";return hold(controller(),e)});
check("forged key signed denied",()=>{const e=signed();e.signatures[1]=sign(base,"audit",rogue.privateKey);return hold(controller(),e)});
check("altered signature denied",()=>{const e=signed();e.signatures[1].sig=e.signatures[1].sig.replace(/^./,e.signatures[1].sig[0]==="A"?"B":"A");return hold(controller(),e)});
check("altered manifest invalid signature",()=>{const e=signed();e.manifest=alt(m=>m.assets[0].sha256="0".repeat(64));return hold(controller(),e)});
check("signed wrong project denied",()=>hold(controller(),signed(alt(m=>m.project="OTHER"))));
check("signed wrong tenant denied",()=>hold(controller(),signed(alt(m=>m.tenant="other-tenant"))));
check("signed rollback version denied",()=>hold(controller(),signed(alt(m=>m.version=1))));
check("signed future unpinned denied",()=>hold(controller(),signed(alt(m=>m.version=3))));
check("expired signed denied",()=>hold(controller({clock:160})));
check("future issued signed denied",()=>hold(controller({clock:99})));
check("unknown clock denied",()=>hold(controller({unknownClock:true})));
check("clock reversal after valid signed failed restore",()=>{const c=controller();if(!hold(c,signed(),{alpha:[1],beta:fixture.beta}))return false;c.advance(119);return hold(c)});
check("freeze after expired clock cannot rewind",()=>{const c=controller({clock:160});if(!hold(c))return false;c.advance(120);return hold(c)&&c.state().last===160});
check("malformed request at later clock prevents rewind",()=>{const c=controller({clock:150});if(!hold(c,null))return false;c.advance(120);return hold(c)&&c.state().last===150});
check("replay exact signed denied",()=>{const c=controller();return ok(c)&&hold(c)});
check("STOP sticky even unknown clock",()=>{const c=controller({unknownClock:true});c.stop();c.advance(120);return hold(c)&&c.state().stopped});
check("revoked signer denied",()=>{const c=controller();c.revoke("audit");return hold(c)});
check("revoked signer not needed in alternate pair",()=>{const c=controller();c.revoke("audit");return ok(c,signed(base,["release","steward"]))});
check("changed file bytes denied",()=>hold(controller(),signed(),{alpha:[...fixture.alpha.slice(0,-1),0],beta:fixture.beta}));
check("missing file denied",()=>hold(controller(),signed(),{alpha:fixture.alpha}));
check("extra file denied",()=>hold(controller(),signed(),{...fixture,extra:[1]}));
check("sparse bytes denied",()=>{const f=clone(fixture);delete f.beta[0];return hold(controller(),signed(),f)});
check("non-byte values denied",()=>{const f=clone(fixture);f.beta[0]="0";return hold(controller(),signed(),f)});
check("manifest hidden toJSON denied no callbacks",()=>{const e=signed();const m=clone(base);Object.defineProperty(m,"toJSON",{value:()=>{called++;return base}});e.manifest=m;return hold(controller(),e)&&called===0});
check("signature getter denied no callbacks",()=>{const e=signed();Object.defineProperty(e.signatures[0],"sig",{get:()=>{called++;return "x"},enumerable:true});return hold(controller(),e)&&called===0});
check("asset size getter denied no callbacks",()=>{const e=signed();e.manifest=clone(base);Object.defineProperty(e.manifest.assets[0],"size",{get:()=>{called++;return 15},enumerable:true});return hold(controller(),e)&&called===0});
check("files data getter denied no callbacks",()=>{const f={alpha:fixture.alpha};Object.defineProperty(f,"beta",{get:()=>{called++;return fixture.beta},enumerable:true});return hold(controller(),signed(),f)&&called===0});
check("custom slice denied no callbacks",()=>{const f=clone(fixture);Object.defineProperty(f.beta,"slice",{value:()=>{called++;return [9]}});return hold(controller(),signed(),f)&&called===0});
check("signature list extra symbol denied",()=>{const e=signed();e.signatures[Symbol("x")]=1;return hold(controller(),e)});
check("envelope unknown field denied",()=>hold(controller(),{...signed(),tool:"arbitrary"}));
check("same semantic reordered fields valid canonical",()=>{const e=signed();e.manifest=Object.fromEntries(Object.entries(base).reverse());return ok(controller(),e)});
check("returned bytes detached from mutable input",()=>{const f=clone(fixture),r=controller().preflight(signed(),f);f.alpha[0]^=1;return r.ok&&sha(Buffer.from(r.files.alpha))===assets[0].sha256});
check("no callback executed",()=>called===0);
const elapsed=Number(process.hrtime.bigint()-t0)/1e6;
const result={status:"SYNTHETIC_ED25519_ONLY",runtime:process.version,algorithm:"Ed25519 via Node crypto; ephemeral memory-only",tests,passed:tests.filter(x=>x.pass).length,total:tests.length,elapsedMs:elapsed,assetBytes:assets.reduce((n,a)=>n+a.size,0),threshold:"2 distinct roles from pinned 3 synthetic public keys",fixtureManifestSHA256:sha(bytes(manifest(base))),noRealKeysOrSignaturesReturned:true,externalCalls:0,realFiles:0,actualAuthority:false,limitations:"No TUF/in-toto compliance, root rotation, durable clock/version/STOP, actual PKI/auth/custody, threshold governance or transport parsing proof. No untrusted JS Proxy security claim. No financial authority, real data, or deployment."};
console.log(JSON.stringify(result));
