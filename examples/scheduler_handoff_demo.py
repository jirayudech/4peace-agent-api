"""4P SD/Dot/Codex handoff: local synthetic SQLite only, no external action."""
import sqlite3, tempfile, pathlib, shutil, hashlib, json, time, contextlib, os
ROOT=pathlib.Path(tempfile.gettempdir())
WORKERS={"SD","DOT","CODEX"}
ASSET="f"*64
DEST="SYNTH_DEST"
JOB="SYNTH_JOB"
CLOCK_MAX=10**9
# A separate local anchor survives a stale job-only snapshot; both original trusted
# DBs can still be rolled back together. Production must have an independently
# authoritative monotonic epoch, time, identity and destination reconciliation.
def connect(job,anchor,create=False):
 if not create and (not pathlib.Path(job).is_file() or not pathlib.Path(anchor).is_file()):raise FileNotFoundError("ANCHOR_OR_JOB_MISSING_HOLD")
 c=sqlite3.connect(job,timeout=.1,isolation_level=None)
 c.execute("ATTACH DATABASE ? AS anchor",(str(anchor),))
 c.execute("PRAGMA main.journal_mode=DELETE")
 c.execute("PRAGMA anchor.journal_mode=DELETE")
 c.execute("PRAGMA main.synchronous=FULL");c.execute("PRAGMA anchor.synchronous=FULL")
 c.row_factory=sqlite3.Row
 return c
def initialize(c):
 c.executescript("""
 CREATE TABLE IF NOT EXISTS anchor.control(id INTEGER PRIMARY KEY CHECK(id=1),epoch INTEGER NOT NULL,clock INTEGER NOT NULL,stop INTEGER NOT NULL,rev INTEGER NOT NULL);
 INSERT OR IGNORE INTO anchor.control VALUES(1,1,0,0,0);
 CREATE TABLE IF NOT EXISTS state(id INTEGER PRIMARY KEY CHECK(id=1),epoch INTEGER NOT NULL,clock INTEGER NOT NULL,stop INTEGER NOT NULL,rev INTEGER NOT NULL);
 INSERT OR IGNORE INTO state VALUES(1,1,0,0,0);
 CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,artifact TEXT NOT NULL,dest TEXT NOT NULL,state TEXT NOT NULL CHECK(state IN('QUEUED','LEASED','UNKNOWN','DONE')),worker TEXT,fence INTEGER NOT NULL,epoch INTEGER NOT NULL,until INTEGER,submission INTEGER NOT NULL DEFAULT 0,submission_key TEXT,result TEXT);
 CREATE TABLE IF NOT EXISTS proofs(id TEXT PRIMARY KEY,job TEXT NOT NULL,submission INTEGER NOT NULL,status TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(n INTEGER PRIMARY KEY,op TEXT NOT NULL,epoch INTEGER,time INTEGER,job TEXT);
 INSERT OR IGNORE INTO jobs VALUES('SYNTH_JOB','ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff','SYNTH_DEST','QUEUED',NULL,0,1,NULL,0,NULL,NULL);
 """)
def valid_now(n):return type(n) is int and 0<=n<=CLOCK_MAX
def item(c):return dict(c.execute("SELECT * FROM jobs WHERE id=?",(JOB,)).fetchone())
def control(c):return tuple(c.execute("SELECT epoch,clock,stop,rev FROM anchor.control WHERE id=1").fetchone())
def local(c):return tuple(c.execute("SELECT epoch,clock,stop,rev FROM state WHERE id=1").fetchone())
@contextlib.contextmanager
def tx(c):
 c.execute("BEGIN IMMEDIATE")
 try:
  yield
  c.execute("COMMIT")
 except BaseException:
  c.execute("ROLLBACK");raise
def observe(c,now,allow_stop=False):
 try:a=control(c);m=local(c)
 except (sqlite3.Error,TypeError):return None,"ANCHOR_MISSING_OR_CORRUPT"
 if a!=m:return None,"ANCHOR_MISMATCH"
 if not valid_now(now) or now<a[1]:return None,"CLOCK_HOLD"
 c.execute("UPDATE state SET clock=?,rev=rev+1 WHERE id=1",(now,));c.execute("UPDATE anchor.control SET clock=?,rev=rev+1 WHERE id=1",(now,))
 if a[2] and not allow_stop:return None,"STOP"
 return a[0],None
def audit(c,op,e,n):c.execute("INSERT INTO audit(op,epoch,time,job) VALUES(?,?,?,?)",(op,e,n,JOB))
def claim(c,worker,now,ttl=5):
 with tx(c):
  e,err=observe(c,now)
  if err:return err
  # The controller clock is an independently observed fixture value. Record valid time
  # before all denied input/horizon/policy results; never propagate invalid timestamps.
  if type(worker) is not str or worker not in WORKERS or type(ttl) is not int or not 1<=ttl<=10:return "BAD_INPUT"
  if now+ttl>CLOCK_MAX:return "CLOCK_HOLD"
  q=item(c)
  if q["state"]=="UNKNOWN":return "EXTERNAL_UNKNOWN_HOLD"
  if q["state"]=="DONE":return "DONE"
  if q["state"]=="LEASED" and q["until"]>now:return "BUSY"
  rc=c.execute("UPDATE jobs SET state='LEASED',worker=?,fence=fence+1,epoch=?,until=? WHERE id=? AND fence=? AND (state='QUEUED' OR (state='LEASED' AND until<=?))",(worker,e,now+ttl,JOB,q["fence"],now)).rowcount
  if rc!=1:return "CAS_HOLD"
  z=item(c);audit(c,"CLAIM",e,now)
  return (JOB,worker,z["fence"],e)
def valid_token(q,t,e,now):
 return type(t) is tuple and len(t)==4 and type(t[0]) is str and type(t[1]) is str and type(t[2]) is int and type(t[3]) is int and t[2]>=1 and t[3]>=1 and t==(q["id"],q["worker"],q["fence"],e) and q["epoch"]==e and q["state"]=="LEASED" and type(q["until"]) is int and q["until"]>now
def key_for(q):return hashlib.sha256((q["id"]+q["artifact"]+q["dest"]).encode()).hexdigest()
def intent(c,t,now,artifact=ASSET,dest=DEST):
 with tx(c):
  e,err=observe(c,now)
  if err:return err
  q=item(c)
  if not valid_token(q,t,e,now):return "FENCE_HOLD"
  if artifact!=q["artifact"] or dest!=q["dest"]:return "IDENTITY_HOLD"
  # Atomic pre-submit UNKNOWN marker; this module never performs submission.
  rc=c.execute("UPDATE jobs SET state='UNKNOWN',submission=submission+1,submission_key=?,until=NULL WHERE id=? AND state='LEASED' AND fence=? AND epoch=?",(key_for(q),JOB,q["fence"],e)).rowcount
  if rc!=1:return "CAS_HOLD"
  audit(c,"INTENT_UNKNOWN",e,now);return "UNKNOWN"
def restart(c,expected,now):
 with tx(c):
  e,err=observe(c,now)
  if err:return err
  if type(expected) is not int or expected!=e:return "EPOCH_CAS_HOLD"
  c.execute("UPDATE state SET epoch=? WHERE id=1 AND epoch=?",(e+1,e));c.execute("UPDATE anchor.control SET epoch=? WHERE id=1 AND epoch=?",(e+1,e))
  # A valid controller takeover is explicit, not inferred from missing heartbeat.
  c.execute("UPDATE jobs SET state='QUEUED',worker=NULL,until=NULL,epoch=? WHERE state='LEASED'",(e+1,))
  audit(c,"RESTART",e+1,now);return e+1
def stop(c):
 # Sticky controller intent, no timestamp argument needed; do not trust a worker.
 with tx(c):
  try:a=control(c);m=local(c)
  except (sqlite3.Error,TypeError):return "ANCHOR_MISSING_OR_CORRUPT"
  if m!=a:return "ANCHOR_MISMATCH"
  if a[2]:return "REPLAY"
  c.execute("UPDATE state SET stop=1,rev=rev+1");c.execute("UPDATE anchor.control SET stop=1,rev=rev+1");audit(c,"STOP",a[0],a[1]);return "STOPPED"
# Only a synthetic controller-issued typed observation from the local fixture allowlist.
# No downstream API, no actual identity or signed evidence. Scope includes attempt number.
class FixtureReconciler:
 def __init__(self):self._issued={}
 def issue(self,c,pid,status,external_id=None):
  q=item(c)
  assert q["state"]=="UNKNOWN" and status in ("LANDED","TERMINAL_NO_ACTION")
  assert isinstance(pid,str) and pid.startswith("PROOF-") and pid not in self._issued
  assert (status=="LANDED" and external_id=="SYNTH_EXTERNAL") or (status=="TERMINAL_NO_ACTION" and external_id is None)
  p=(pid,q["id"],q["submission"],q["submission_key"],q["artifact"],q["dest"],status,external_id)
  self._issued[pid]=p
  return p
 def verify(self,p):
  return type(p) is tuple and len(p)==8 and all(type(p[i]) is str for i in (0,1,3,4,5,6)) and type(p[2]) is int and p[2]>=1 and (p[7] is None or type(p[7]) is str) and self._issued.get(p[0])==p
# Controller-owned synthetic fixture; never supplied by request. This is not real identity/PKI.
PINNED_RECONCILER=FixtureReconciler()
def reconcile(c,p,now,*caller_issuer):
 with tx(c):
  e,err=observe(c,now,allow_stop=True)
  if err:return err
  if caller_issuer:return "PROOF_HOLD"
  if not PINNED_RECONCILER.verify(p):return "PROOF_HOLD"
  pid,j,n,k,a,d,status,ex=p
  old=c.execute("SELECT job,submission,status FROM proofs WHERE id=?",(pid,)).fetchone()
  if old:return "REPLAY" if tuple(old)==(j,n,status) else "PROOF_CONFLICT"
  q=item(c)
  if q["state"]!="UNKNOWN" or (j,n,k,a,d)!=(JOB,q["submission"],q["submission_key"],q["artifact"],q["dest"]):return "IDENTITY_HOLD"
  # STOP allows read-only reconciliation/terminal recording, never new claims.
  if status=="LANDED":new="DONE"
  elif status=="TERMINAL_NO_ACTION":new="QUEUED"
  else:return "PROOF_HOLD"
  rc=c.execute("UPDATE jobs SET state=?,worker=NULL,until=NULL,epoch=?,result=? WHERE id=? AND state='UNKNOWN' AND submission=? AND submission_key=?",(new,e,ex,JOB,n,k)).rowcount
  if rc!=1:return "CAS_HOLD"
  c.execute("INSERT INTO proofs VALUES(?,?,?,?)",(pid,JOB,n,status));audit(c,"RECONCILE_"+status,e,now);return new
def main():
 start=time.perf_counter();tests=[]
 def check(name,a,b):tests.append({"name":name,"pass":a==b,"actual":a,"expected":b})
 with tempfile.TemporaryDirectory(prefix="4peace-handoff-synthetic-",dir=ROOT) as td:
  d=pathlib.Path(td);job=d/"jobs.sqlite";anchor=d/"anchor.sqlite"
  c=connect(job,anchor,create=True);initialize(c)
  check("disk files present",job.is_file() and anchor.is_file(),True)
  old=d/"stale.sqlite";shutil.copyfile(job,old)
  c2=connect(job,anchor)
  t=claim(c,"SD",1);check("initial claim",t,(JOB,"SD",1,1));check("live lease other Dot blocked",claim(c2,"DOT",2),"BUSY")
  check("no heartbeat not enough Codex",claim(c2,"CODEX",3),"BUSY")
  check("bad token cannot mark",intent(c2,(JOB,"DOT",1,1),3),"FENCE_HOLD")
  check("V2 bool fence and epoch rejected",intent(c,(JOB,"SD",True,True),3),"FENCE_HOLD")
  check("V2 float fence and epoch rejected",intent(c,(JOB,"SD",1.0,1.0),3),"FENCE_HOLD")
  check("V2 mixed bool rejected",intent(c,(JOB,"SD",1,True),3),"FENCE_HOLD")
  check("V2 malformed token leaves leased",item(c)["state"],"LEASED")
  check("wrong artifact no intent",intent(c,t,3,artifact="e"*64),"IDENTITY_HOLD")
  check("wrong destination no intent",intent(c,t,3,dest="OTHER"),"IDENTITY_HOLD")
  check("clock rollback no reclaim",claim(c2,"DOT",2),"CLOCK_HOLD")
  check("explicit restart epoch CAS wrong",restart(c2,99,4),"EPOCH_CAS_HOLD")
  check("old lease invalid after explicit takeover",restart(c2,1,4),2)
  check("stale SD writer fenced",intent(c,t,4),"FENCE_HOLD")
  t2=claim(c2,"DOT",4);check("Dot higher epoch claim",t2,(JOB,"DOT",2,2))
  check("single claim across connections",claim(c,"CODEX",4),"BUSY")
  # Same epoch and clock checkpoint immediately before the intent: rev guard must catch stale state.
  check("same-clock clock checkpoint",claim(c,"SD",5),"BUSY")
  sameclock=d/"sameclock.sqlite";shutil.copyfile(job,sameclock)
  check("intent persisted before possible submission",intent(c2,t2,5),"UNKNOWN")
  stale_same=connect(sameclock,anchor)
  check("same epoch/clock but stale revision HOLD",claim(stale_same,"CODEX",5),"ANCHOR_MISMATCH");stale_same.close()
  check("no duplicate submit intent",intent(c2,t2,5),"FENCE_HOLD")
  k=item(c)["submission_key"];check("stable typed submission key",len(k),64)
  check("expired time not authority UNKNOWN",claim(c,"CODEX",20),"EXTERNAL_UNKNOWN_HOLD")
  check("explicit restart preserves UNKNOWN",restart(c,2,20),3)
  check("UNKNOWN after takeover no claim",claim(c2,"CODEX",21),"EXTERNAL_UNKNOWN_HOLD")
  c.close();c2.close();c=connect(job,anchor)
  check("disk reopen preserves UNKNOWN",item(c)["state"],"UNKNOWN")
  check("durable epoch after reopen",control(c)[0],3)
  stale=connect(old,anchor);check("old checkpoint attaches but HOLD",claim(stale,"CODEX",22),"ANCHOR_MISMATCH");stale.close()
  missing=False
  try:connect(job,d/"missing-anchor.sqlite")
  except FileNotFoundError:missing=True
  check("missing anchor does not recreate authority",missing and not (d/"missing-anchor.sqlite").exists(),True)
  issuer=PINNED_RECONCILER
  check("unknown forged no-action receipt HOLD",reconcile(c,("PROOF-X",JOB,1,k,ASSET,DEST,"TERMINAL_NO_ACTION",None),22),"PROOF_HOLD")
  rogue=FixtureReconciler();rogue_p=rogue.issue(c,"PROOF-ROGUE","TERMINAL_NO_ACTION")
  check("V2 fresh caller issuer explicitly rejected",reconcile(c,rogue_p,22,rogue),"PROOF_HOLD")
  check("V2 fresh issuer proof without issuer rejected",reconcile(c,rogue_p,22),"PROOF_HOLD")
  check("V2 rogue proof leaves UNKNOWN",item(c)["state"],"UNKNOWN")
  p=issuer.issue(c,"PROOF-1","TERMINAL_NO_ACTION")
  wrong=p[:5]+("OTHER",)+p[6:]
  check("wrong destination proof denied",reconcile(c,wrong,22),"PROOF_HOLD")
  check("verified terminal no-action allows queued",reconcile(c,p,22),"QUEUED")
  check("proof replay no new state",reconcile(c,p,23),"REPLAY")
  t3=claim(c,"CODEX",23);check("new claim after explicit proof",t3,(JOB,"CODEX",3,3))
  check("old Dot cannot mark",intent(c,t2,23),"FENCE_HOLD")
  check("new intent",intent(c,t3,24),"UNKNOWN")
  check("same idempotency key across retry",item(c)["submission_key"],k)
  check("old no-action proof cannot clear new intent",reconcile(c,p,24),"REPLAY");check("new intent remains UNKNOWN",item(c)["state"],"UNKNOWN")
  p2=issuer.issue(c,"PROOF-2","LANDED","SYNTH_EXTERNAL")
  check("stop sticky before reconciliation",stop(c),"STOPPED")
  check("stop blocks claim",claim(c,"DOT",25),"STOP")
  check("stop blocks new intent",intent(c,t3,25),"STOP")
  check("stop permits terminal recording only",reconcile(c,p2,25),"DONE")
  c.close();c=connect(job,anchor)
  check("reopen STOP sticky",control(c)[2],1)
  check("reopen exact terminal result",item(c)["result"],"SYNTH_EXTERNAL")
  check("done never claimed while stopped",claim(c,"SD",26),"STOP")
  check("terminal proof replay no duplicate",reconcile(c,p2,26),"REPLAY")
  check("no stale clock thaw",claim(c,"CODEX",1),"CLOCK_HOLD")
  check("proof count exactly two",c.execute("SELECT count(*) FROM proofs").fetchone()[0],2)
  check("intent count exactly two after no-action proof",c.execute("SELECT count(*) FROM audit WHERE op='INTENT_UNKNOWN'").fetchone()[0],2)
  check("anchor/main agree",control(c),local(c))
  # Independent boundary DB; never alter current synthetic terminal job.
  bj=d/"boundary.sqlite";ba=d/"boundary-anchor.sqlite";bc=connect(bj,ba,create=True);initialize(bc)
  check("V2 MAX plus TTL rejected",claim(bc,"SD",CLOCK_MAX,5),"CLOCK_HOLD")
  check("V2 overflow leaves queued",item(bc)["state"],"QUEUED")
  # V3 intentional regression: horizon denial now commits monotonic observation.
  check("V3 horizon denial records MAX",control(bc)[1],CLOCK_MAX)
  check("V3 high valid denial blocks stale claim",claim(bc,"DOT",1),"CLOCK_HOLD")
  check("V3 no stale restart after high denial",restart(bc,1,1),"CLOCK_HOLD")
  check("V3 no stale reconciliation after high denial",reconcile(bc,(),1),"CLOCK_HOLD")
  bc.close();bc=connect(bj,ba)
  check("V3 high denial watermark survives disk reopen",control(bc)[1],CLOCK_MAX)
  check("V3 terminal time cannot lease",claim(bc,"SD",CLOCK_MAX,1),"CLOCK_HOLD")
  check("V3 terminal time no state mutation",item(bc)["state"],"QUEUED");bc.close()
  # Positive V2 boundary moved to separate fresh fixture: prior order relied on
  # the very rollback defect V3 fixes. Existing assertions retained as equivalents.
  bj2=d/"boundary-positive.sqlite";ba2=d/"boundary-positive-anchor.sqlite";bc=connect(bj2,ba2,create=True);initialize(bc)
  check("V2 exactly bounded lease accepted",claim(bc,"SD",CLOCK_MAX-5,5),(JOB,"SD",1,1))
  check("V2 lease endpoint exactly MAX",item(bc)["until"],CLOCK_MAX)
  check("V2 endpoint expired no intent",intent(bc,(JOB,"SD",1,1),CLOCK_MAX),"FENCE_HOLD")
  check("V3 endpoint expired records clock",control(bc)[1],CLOCK_MAX)
  check("V3 endpoint stale intent rejected",intent(bc,(JOB,"SD",1,1),CLOCK_MAX-1),"CLOCK_HOLD")
  bc.close()
  # Independent valid-denied and malformed time probes; no poison from invalid timestamps.
  pj=d/"policy.sqlite";pa=d/"policy-anchor.sqlite";pc=connect(pj,pa,create=True);initialize(pc)
  check("V3 invalid timestamp above MAX rejected",claim(pc,"SD",CLOCK_MAX+1),"CLOCK_HOLD")
  check("V3 invalid bool timestamp rejected",claim(pc,"SD",True),"CLOCK_HOLD")
  check("V3 invalid time does not poison",control(pc)[1],0)
  check("V3 valid time bad worker recorded",claim(pc,"UNAUTH",10),"BAD_INPUT")
  check("V3 valid-denied worker watermark",control(pc)[1],10)
  check("V3 stale worker after bad worker denial",claim(pc,"SD",9),"CLOCK_HOLD")
  check("V3 bad TTL updates valid clock",claim(pc,"SD",11,0),"BAD_INPUT")
  check("V3 newer valid clock at denied TTL",control(pc)[1],11)
  check("V3 stale after TTL denial",claim(pc,"SD",10),"CLOCK_HOLD")
  check("V3 caller issuer denial records time",reconcile(pc,(),12,FixtureReconciler()),"PROOF_HOLD")
  check("V3 stale after issuer denial",claim(pc,"SD",11),"CLOCK_HOLD")
  check("V3 STOP valid no timestamp",stop(pc),"STOPPED")
  check("V3 valid stopped claim records time",claim(pc,"SD",20),"STOP")
  check("V3 stopped watermark",control(pc)[1],20)
  check("V3 stale restart stopped",restart(pc,1,19),"CLOCK_HOLD")
  check("V3 stale reconcile stopped",reconcile(pc,(),19),"CLOCK_HOLD")
  pc.close()
  # Actual lock contention in a second connection against SQLite on-disk DB.
  c2=connect(job,anchor);c.execute("BEGIN IMMEDIATE");locked=False
  try:
   c2.execute("BEGIN IMMEDIATE")
  except sqlite3.OperationalError:locked=True
  finally:c.execute("ROLLBACK")
  check("second writer lock prevented",locked,True)
  c.close();c2.close()
  # No persistent real records; local temporary synthetic DBs auto-cleaned.
  files_before_cleanup=[x.name for x in d.iterdir()]
 result={"status":"V3_SYNTHETIC_DISK_ONLY","engine":sqlite3.sqlite_version,"passed":sum(x["pass"] for x in tests),"total":len(tests),"tests":tests,"elapsedMs":round((time.perf_counter()-start)*1000,3),"actualDisk":True,"filesCreatedCount":len(files_before_cleanup),"temporaryDirectoryRemoved":not d.exists(),"externalSubmissions":0,"productionChanged":False,"limits":"Separate anchor epoch/clock/revision detects stale job-only DB; full joint rollback, malicious process, actual verified clock/identity, external atomicity/reconciliation, cross-host durability and power-loss not proven. Controller-pinned fixture issuer only, not real authentication or downstream action."}
 print(json.dumps(result,sort_keys=True))
if __name__=="__main__":main()
