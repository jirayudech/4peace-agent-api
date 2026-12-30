const receipt = (function run(){
function sha256(bytes){const b=Array.from(bytes),n=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);for(let i=7;i>=0;i--)b.push(i>=4?0:(n>>>(8*i))&255);const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];let H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];const rr=(x,n)=>(x>>>n)|(x<<(32-n));for(let o=0;o<b.length;o+=64){let w=[];for(let i=0;i<16;i++){const j=o+4*i;w.push(b[j]<<24|b[j+1]<<16|b[j+2]<<8|b[j+3]);}for(let i=16;i<64;i++){let x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rr(x,7)^rr(x,18)^(x>>>3))+w[i-7]+(rr(y,17)^rr(y,19)^(y>>>10)))|0}let [a,c,d,e,f,g,h,j]=H;for(let i=0;i<64;i++){let t1=(j+(rr(f,6)^rr(f,11)^rr(f,25))+((f&g)^(~f&h))+K[i]+w[i])|0,t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&c)^(a&d)^(c&d)))|0;[a,c,d,e,f,g,h,j]=[(t1+t2)|0,a,c,d,(e+t1)|0,f,g,h]}H=H.map((x,i)=>(x+[a,c,d,e,f,g,h,j][i])|0)}return H.map(x=>(x>>>0).toString(16).padStart(8,"0")).join("")}
const ascii=s=>Array.from(s,c=>c.charCodeAt(0));const clone=x=>JSON.parse(JSON.stringify(x)); // trusted synthetic fixture helpers only
const hashPattern=/^[0-9a-f]{64}$/;
// Strict data-only extraction. Reject extra own names/symbols, nonenumerable fields,
// accessors, custom prototypes and sparse arrays. No generic JS Proxy safety claim.
function record(x,keys,partial=false){try{
 if(x===null||typeof x!=="object"||Array.isArray(x)||Object.getPrototypeOf(x)!==Object.prototype)return null;
 const actual=Reflect.ownKeys(x);if(actual.some(k=>typeof k!=="string"||!keys.includes(k))||(!partial&&actual.length!==keys.length))return null;
 const entries=[];for(const k of keys){if(!actual.includes(k))continue;const d=Object.getOwnPropertyDescriptor(x,k);if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;entries.push([k,d.value])}
 return Object.fromEntries(entries);
}catch{return null}}
function dense(x,max,min=0){try{
 if(!Array.isArray(x)||Object.getPrototypeOf(x)!==Array.prototype)return null;
 const l=Object.getOwnPropertyDescriptor(x,"length");if(!l||!Object.hasOwn(l,"value")||!Number.isSafeInteger(l.value)||l.value<min||l.value>max)return null;
 const keys=Reflect.ownKeys(x);if(keys.length!==l.value+1)return null;
 const out=[];for(let i=0;i<l.value;i++){const d=Object.getOwnPropertyDescriptor(x,String(i));if(!d||!Object.hasOwn(d,"value")||d.enumerable!==true)return null;out.push(d.value)}
 return out;
}catch{return null}}
function normalizedBytes(x){const a=dense(x,1024);return a!==null&&a.every(v=>typeof v==="number"&&Number.isInteger(v)&&v>=0&&v<=255)?a:null;}
const sample={alpha:ascii("fictional hello"),beta:[0,1,2,127,128,254,255]};
const assets=Object.keys(sample).sort().map(id=>({id,size:sample[id].length,sha256:sha256(sample[id])}));
const manifest={schema:1,project:"SYNTHETIC-4P",version:2,classification:"PUBLIC_FIXTURE",assets};
const trusted=Object.freeze({project:manifest.project,version:manifest.version,root:sha256(ascii(JSON.stringify(manifest))),allow:true});
const roster=Object.freeze(["replica-A","replica-B","replica-C"]);
function holder(id,state="ok",data=sample){return {id,state,data:clone(data)}}
const copies=()=>roster.map(id=>holder(id));
function normalizedManifest(raw,trust){
 const t=record(trust,["project","version","root","allow"]);
 if(!t||t.allow!==true)return {error:"PERMISSION_DENIED"};
 if(t.project!==trusted.project||t.version!==trusted.version||typeof t.root!=="string"||!hashPattern.test(t.root)||t.root!==trusted.root)return {error:"MANIFEST_UNTRUSTED"};
 const m=record(raw,["schema","project","version","classification","assets"]);
 if(!m||m.schema!==1||m.project!==t.project||m.version!==t.version||m.classification!=="PUBLIC_FIXTURE")return {error:"MANIFEST_INVALID"};
 const list=dense(m.assets,8,1);if(!list)return {error:"MANIFEST_INVALID"};
 let prior="",ids=new Set(),safe=[];
 for(const input of list){const a=record(input,["id","size","sha256"]);if(!a||typeof a.id!=="string"||!/^[a-z][a-z0-9_-]{0,31}$/.test(a.id)||a.id<=prior||ids.has(a.id)||!Number.isSafeInteger(a.size)||a.size<1||a.size>1024||typeof a.sha256!=="string"||!hashPattern.test(a.sha256))return {error:"MANIFEST_INVALID"};ids.add(a.id);prior=a.id;safe.push(a)}
 const normalized={schema:m.schema,project:m.project,version:m.version,classification:m.classification,assets:safe};
 if(sha256(ascii(JSON.stringify(normalized)))!==t.root)return {error:"MANIFEST_UNTRUSTED"};
 return {manifest:normalized,trust:t};
}
function validate(raw,trust){return normalizedManifest(raw,trust).error??null;}
function restore(raw,trust,reps){
 const n=normalizedManifest(raw,trust);if(n.error)return {ok:false,reason:n.error,reads:0,files:null};
 const list=dense(reps,3);if(!list)return {ok:false,reason:"REPLICA_ROSTER",reads:0,files:null};
 const keys=n.manifest.assets.map(a=>a.id),seen=new Set(),safe=[];
 for(const rawReplica of list){const r=record(rawReplica,["id","state","data"]);if(!r||typeof r.id!=="string"||!roster.includes(r.id)||seen.has(r.id)||!["ok","offline","denied"].includes(r.state))return {ok:false,reason:"REPLICA_ROSTER",reads:0,files:null};seen.add(r.id);
  // Do not inspect contents of denied/offline replica data. For ok, reject malformed containers
  // before any read, then only read pinned asset fields via safe descriptors.
  const data=r.state==="ok"?record(r.data,keys,true):null;if(r.state==="ok"&&!data)return {ok:false,reason:"REPLICA_INVALID_DATA",reads:0,files:null};
  safe.push({id:r.id,state:r.state,data});
 }
 let stage={},reads=0,events=[];
 for(const a of n.manifest.assets){
  let found=false;
  for(const r of safe){
   if(r.state!=="ok"){events.push(r.state);continue}
   reads++;
   const v=Object.hasOwn(r.data,a.id)?normalizedBytes(r.data[a.id]):null;
   if(!v||v.length!==a.size||sha256(v)!==a.sha256){events.push("corrupt-or-missing");continue}
   stage[a.id]=v;found=true;break;
  }
  if(!found)return {ok:false,reason:"NO_VERIFIED_COPY",reads,events,files:null};
 }
 // The actual returned dense normalized byte arrays are rehashed after staging. No user callbacks.
 for(const a of n.manifest.assets){const v=stage[a.id];if(v.length!==a.size||sha256(v)!==a.sha256)return {ok:false,reason:"FINAL_REHASH_FAILED",reads,events,files:null};}
 return {ok:true,reason:"VERIFIED_COMPLETE",reads,events,files:stage};
}
function publicCommit(raw,trust){const n=normalizedManifest(raw,trust);return n.error?null:{schema:1,commitment:n.trust.root,count:n.manifest.assets.length};}
const tests=[];let start=Date.now();function check(name,f){let ok=false;try{ok=f()===true}catch{}tests.push({name,ok})}
const equal=x=>JSON.stringify(x)===JSON.stringify(sample);
const no=(m=manifest,t=trusted,r=copies())=>{const x=restore(m,t,r);return !x.ok&&x.files===null};
const mutate=(fn)=>{const x=clone(manifest);fn(x);return x};
check("sha256 abc known vector",()=>sha256(ascii("abc"))==="ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
check("sha256 empty known vector",()=>sha256([])==="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
check("baseline exact restore",()=>equal(restore(manifest,trusted,copies()).files));
check("offline A corrupt B recover C",()=>equal(restore(manifest,trusted,[holder(roster[0],"offline"),holder(roster[1],"ok",{alpha:[9],beta:[9]}),holder(roster[2])]).files));
check("all offline fail closed",()=>no(manifest,trusted,roster.map(id=>holder(id,"offline"))));
check("all absent fail",()=>no(manifest,trusted,[]));
check("all corrupt fail",()=>no(manifest,trusted,roster.map(id=>holder(id,"ok",{alpha:[1],beta:[2]}))));
check("single good replica sufficient",()=>equal(restore(manifest,trusted,[holder(roster[2])]).files));
check("one denied and others usable",()=>{const r=restore(manifest,trusted,[holder(roster[0],"denied"),holder(roster[1])]);return r.ok&&r.reads===2&&equal(r.files)});
check("global permission deny no reads",()=>{const r=restore(manifest,{...trusted,allow:false},copies());return !r.ok&&r.reads===0&&r.files===null});
check("stale version rejects",()=>no(mutate(m=>m.version=1)));
check("future version rejects",()=>no(mutate(m=>m.version=3)));
check("wrong project rejects",()=>no(mutate(m=>m.project="OTHER")));
check("wrong root rejects",()=>no(manifest,{...trusted,root:"0".repeat(64)}));
check("changed hash rejects even same size",()=>no(mutate(m=>m.assets[0].sha256="0".repeat(64))));
check("changed length rejects",()=>no(mutate(m=>m.assets[0].size++)));
check("manifest extra key rejects",()=>no(mutate(m=>m.unapproved=true)));
check("duplicate asset rejects",()=>no(mutate(m=>m.assets.push(clone(m.assets[0])))));
check("invalid asset id traversal rejects",()=>no(mutate(m=>m.assets[0].id="../alpha")));
check("duplicate replica rejects",()=>no(manifest,trusted,[holder(roster[0]),holder(roster[0])]));
check("unknown replica rejects",()=>no(manifest,trusted,[holder("replica-X")]));
check("malformed replica state rejects",()=>no(manifest,trusted,[holder(roster[0],"unexpected")]));
check("partial restore never returns partial files",()=>no(manifest,trusted,[holder(roster[0],"ok",{alpha:sample.alpha})]));
check("split valid copies restore atomically",()=>equal(restore(manifest,trusted,[holder(roster[0],"ok",{alpha:sample.alpha}),holder(roster[1],"ok",{beta:sample.beta})]).files));
check("same-sized changed bytes rejected then fallback",()=>{let bad=clone(sample);bad.alpha[0]^=1;const r=restore(manifest,trusted,[holder(roster[0],"ok",bad),holder(roster[1])]);return r.ok&&r.events.includes("corrupt-or-missing")&&equal(r.files)});
check("partial same prefix rejected",()=>no(manifest,trusted,[holder(roster[0],"ok",{alpha:sample.alpha.slice(0,-1),beta:sample.beta})]));
check("out-of-range bytes denied",()=>no(manifest,trusted,[holder(roster[0],"ok",{alpha:[256],beta:sample.beta})]));
check("output is copy not alias",()=>{let rs=copies();let r=restore(manifest,trusted,rs);r.files.alpha[0]^=1;return equal(rs[0].data)});
check("private classification rejects commitment",()=>publicCommit(mutate(m=>m.classification="PRIVATE"),trusted)===null);
check("public aggregate only exact pinned root",()=>{let c=publicCommit(manifest,trusted);return Object.keys(c).sort().join(",")==="commitment,count,schema"&&c.commitment===trusted.root&&publicCommit(manifest,{...trusted,allow:false})===null});
check("unsorted manifest rejected",()=>no(mutate(m=>m.assets.reverse())));
check("null manifest rejects",()=>no(null));
// 18 described independent parsed-JSON equivalents, not byte-for-byte hidden reviewer tests.
const parsed=x=>JSON.parse(JSON.stringify(x));
check("EQ01 parsed normal",()=>equal(restore(parsed(manifest),parsed(trusted),parsed(copies())).files));
check("EQ02 parsed mixed offline/corrupt/recovery",()=>equal(restore(parsed(manifest),parsed(trusted),parsed([holder(roster[0],"offline"),holder(roster[1],"ok",{alpha:[9],beta:[9]}),holder(roster[2])])).files));
check("EQ03 parsed denied no disclosure",()=>no(parsed(manifest),parsed({...trusted,allow:false}),parsed(copies())));
check("EQ04 parsed stale manifest",()=>no(parsed(mutate(m=>m.version=1)),parsed(trusted),parsed(copies())));
check("EQ05 parsed future manifest",()=>no(parsed(mutate(m=>m.version=3)),parsed(trusted),parsed(copies())));
check("EQ06 parsed bad root",()=>no(parsed(manifest),parsed({...trusted,root:"f".repeat(64)}),parsed(copies())));
check("EQ07 parsed unknown id",()=>no(manifest,trusted,parsed([holder("other")])));
check("EQ08 parsed duplicate roster",()=>no(manifest,trusted,parsed([holder(roster[0]),holder(roster[0])])));
check("EQ09 parsed corrupt byte",()=>{const r=parsed(copies());r[0].data.alpha[0]^=1;return equal(restore(manifest,trusted,r).files)});
check("EQ10 parsed partial missing",()=>no(manifest,trusted,parsed([holder(roster[0],"ok",{alpha:sample.alpha})])));
check("EQ11 parsed split good sources",()=>equal(restore(manifest,trusted,parsed([holder(roster[0],"ok",{alpha:sample.alpha}),holder(roster[1],"ok",{beta:sample.beta})])).files));
check("EQ12 parsed all denied",()=>no(manifest,trusted,parsed(roster.map(id=>holder(id,"denied")))));
check("EQ13 parsed extra asset",()=>no(parsed(mutate(m=>m.assets.push({id:"gamma",size:1,sha256:sha256([1])})))));
check("EQ14 parsed byte numeric string",()=>no(manifest,trusted,parsed([holder(roster[0],"ok",{alpha:["1"],beta:sample.beta})])));
check("EQ15 parsed negative byte",()=>no(manifest,trusted,parsed([holder(roster[0],"ok",{alpha:[-1],beta:sample.beta})])));
check("EQ16 parsed malformed trust type",()=>no(manifest,parsed({...trusted,allow:"true"}),copies()));
check("EQ17 parsed private public commit denied",()=>publicCommit(parsed(mutate(m=>m.classification="PRIVATE")),parsed(trusted))===null);
check("EQ18 parsed reordered field manifest pinned",()=>equal(restore(Object.fromEntries(Object.entries(parsed(manifest)).reverse()),parsed(trusted),parsed(copies())).files));
// Exact three reported exploit shapes + strict descriptor/array trust and no callback tests.
let called=0;
const rawHolder=(data)=>({id:roster[0],state:"ok",data});
check("EXP01 sparse beta hole rejected no files",()=>{let beta=sample.beta.slice();delete beta[0];return no(manifest,trusted,[rawHolder({alpha:sample.alpha,beta})])});
check("EXP02 hidden slice cannot alter verified bytes",()=>{let alpha=sample.alpha.slice();Object.defineProperty(alpha,"slice",{value:()=>{called++;return [255]}});return no(manifest,trusted,[rawHolder({alpha,beta:sample.beta})])&&called===0});
check("EXP03 replica data getter never invoked",()=>{const rr={id:roster[0],state:"ok"};Object.defineProperty(rr,"data",{get:()=>{called++;return sample},enumerable:true});return no(manifest,trusted,[rr])&&called===0});
check("new sparse byte no callback and fallback verified",()=>{let beta=sample.beta.slice();delete beta[0];return equal(restore(manifest,trusted,[rawHolder({alpha:sample.alpha,beta}),holder(roster[1])]).files)});
check("new byte own extra symbol rejected",()=>{let alpha=sample.alpha.slice();alpha[Symbol("x")]=1;return no(manifest,trusted,[rawHolder({alpha,beta:sample.beta})])});
check("new byte index getter no callback",()=>{let alpha=sample.alpha.slice();Object.defineProperty(alpha,"0",{get:()=>{called++;return sample.alpha[0]},enumerable:true});return no(manifest,trusted,[rawHolder({alpha,beta:sample.beta})])&&called===0});
check("new byte index hidden rejected",()=>{let alpha=sample.alpha.slice();Object.defineProperty(alpha,"0",{value:alpha[0],enumerable:false});return no(manifest,trusted,[rawHolder({alpha,beta:sample.beta})])});
check("new array custom prototype rejected",()=>{let a=sample.alpha.slice();Object.setPrototypeOf(a,Object.create(Array.prototype));return no(manifest,trusted,[rawHolder({alpha:a,beta:sample.beta})])});
check("new data asset getter no callback",()=>{const d={beta:sample.beta};Object.defineProperty(d,"alpha",{get:()=>{called++;return sample.alpha},enumerable:true});return no(manifest,trusted,[rawHolder(d)])&&called===0});
check("new data unknown own hidden property rejected",()=>{const d={...sample};Object.defineProperty(d,"hidden",{value:true});return no(manifest,trusted,[rawHolder(d)])});
check("new replica symbol rejected",()=>{const rr=holder(roster[0]);rr[Symbol("x")]=1;return no(manifest,trusted,[rr])});
check("new manifest hidden toJSON rejected no execute",()=>{const m=clone(manifest);Object.defineProperty(m,"toJSON",{value:()=>{called++;return manifest}});return no(m)&&called===0});
check("new trust root getter rejected no execute",()=>{const t={...trusted};Object.defineProperty(t,"root",{get:()=>{called++;return trusted.root},enumerable:true});return no(manifest,t,copies())&&called===0});
check("new manifest asset list sparse rejected",()=>{const m=clone(manifest);delete m.assets[0];return no(m)});
check("new nested asset getter no execute",()=>{const m=clone(manifest);Object.defineProperty(m.assets[0],"size",{get:()=>{called++;return assets[0].size},enumerable:true});return no(m)&&called===0});
check("new replica roster hidden slice rejected",()=>{const rr=copies();Object.defineProperty(rr,"slice",{value:()=>{called++;return []}});return no(manifest,trusted,rr)&&called===0});
check("new denied replica data getter ignored fields not read",()=>{const d={};Object.defineProperty(d,"alpha",{get:()=>{called++;return sample.alpha},enumerable:true});return equal(restore(manifest,trusted,[{id:roster[0],state:"denied",data:d},holder(roster[1])]).files)&&called===0});
check("new output byte exact rehash and dense",()=>{let x=restore(manifest,trusted,copies());return x.ok&&manifest.assets.every(a=>normalizedBytes(x.files[a.id])!==null&&sha256(x.files[a.id])===a.sha256)});
check("new final hash remains independent of source mutation",()=>{let rr=copies();let x=restore(manifest,trusted,rr);rr[0].data.alpha[0]^=1;return x.ok&&sha256(x.files.alpha)===assets[0].sha256});
check("new self-forged alternate manifest/root denied",()=>{const m=mutate(m=>m.assets[0].sha256=sha256([1]));const t={...trusted,root:sha256(ascii(JSON.stringify(m)))};return no(m,t,copies())});
check("new zero untrusted callbacks",()=>called===0);
const failover=restore(manifest,trusted,[holder(roster[0],"offline"),holder(roster[1],"ok",{alpha:[9],beta:[9]}),holder(roster[2])]);
return {status:"V2_LOCAL_SYNTHETIC_ONLY",pass:tests.filter(t=>t.ok).length,total:tests.length,tests,elapsedMs:Date.now()-start,assetBytes:assets.reduce((a,b)=>a+b.size,0),modeledFullReplicaBytes:3*assets.reduce((a,b)=>a+b.size,0),manifestHash:trusted.root,failover:{ok:failover.ok,reads:failover.reads,byteExact:equal(failover.files)},allMissing:restore(manifest,trusted,[]),publicFixtureCommit:publicCommit(manifest,trusted),externalActions:0,realFaultDomains:0,liveAdoption:false}
})();
console.log(JSON.stringify(receipt,null,2));
