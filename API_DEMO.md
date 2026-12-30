# 4Peace Agent API — a private synthetic proof of concept V2

**Less suffering. More peace. / ลดทุกข์ เพิ่มสันติสุข**

A small, reproducible, service-to-service API for our **own** future nonprofit platform. Instead of repeatedly asking a human to approve the same lawful routine action, an accountable steward validates an eligible organization and project once, grants narrowly scoped short-lived credentials, then the agent can submit, claim and complete only the approved job type. The steward can stop work or revoke the credential at any time. Public knowledge is open to everyone; actual machine access is reserved for eligible public-benefit nonprofits operating within an approved project and purpose. No external site is involved.

**Boundary:** synthetic, loopback-only, single process, in memory, no real registration, accounts, personal data, payment, external action, media publication, filesystem/command/URL execution, or deployment. The demo does not circumvent any third-party CAPTCHA, access control, quota, service term or approval. It does not grant legal authority, create a charity, verify any real organization, or establish a new public endpoint. All identifiers are fictional fixtures and credentials are freshly generated in memory. Source availability/license terms require separate explicit repository-owner review; not an OSI open-source claim. No third-party package, model, asset or credential is required.

## Run locally (Python 3.10+; standard library only)

```sh
python demo.py
python emergency_demo.py
python -m unittest -v test_api.py test_emergency.py
```

The demo starts an ephemeral server bound **only** to 127.0.0.1, exercises actual HTTP from an in-process test client, prints a sanitized transcript (never the steward or worker bearer token), and shuts down. The test suite also opens only loopback connections and closes them. No fixed public port, no daemon, no install or network service required. Do not expose this prototype externally.

## API surface (all POST JSON)

Every request requires `Authorization: Bearer <SYNTHETIC_TOKEN>` and `Content-Type: application/json`. The token placeholder is not a real secret or usable credential. The in-process bootstrap gives a random, expiring steward token **once**; use the demo, not hardcoded credentials or command-line logs.

| Route | Scope | Contract |
|---|---|---|
| /v1/admin/provision | steward | verified eligible nonprofit + approved project/purpose + fixture alias + scopes + TTL; returns a worker token once to the authenticated steward |
| /v1/admin/revoke | steward | revoke by credential ID; repeated calls safe |
| /v1/admin/stop | steward | sticky global STOP, no worker effects afterward |
| /v1/admin/audit | steward | bounded metadata-only audit, no token, payload or private data |
| /v1/jobs/submit | submit | typed finite SYNTHETIC_SUM job; context/job/request IDs |
| /v1/jobs/claim | claim | claim READY or expired synthetic lease; one live holder with monotonic fence |
| /v1/jobs/complete | complete | same credential, current fence, unexpired lease and exact verified synthetic result |
| /v1/jobs/status | read | own approved tenant/project/purpose; no raw payload returned |

### Fictional example bodies

Provision (steward credential):

```json
{"tenant":"charity-a","worker":"worker-a","project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT","scopes":["submit","claim","complete","read"],"ttl_seconds":900}
```

Submit (worker credential):

```json
{"tenant":"charity-a","project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT","context_id":"CTX-0001","job_id":"JOB-0001","request_id":"REQ-0001","kind":"SYNTHETIC_SUM","payload":{"values":[3,4]}}
```

Claim:

```json
{"tenant":"charity-a","project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT","context_id":"CTX-0001","job_id":"JOB-0001","request_id":"REQ-0002"}
```

Complete (only if the returned live fence is 1):

```json
{"tenant":"charity-a","project_id":"SYNTHETIC-LEARNING","purpose":"PUBLIC_BENEFIT","context_id":"CTX-0001","job_id":"JOB-0001","request_id":"REQ-0003","fence":1,"result":{"sum":7,"count":2}}
```

Other admin inputs: stop/audit `{}`, revoke `{"credential_id":"<SYNTHETIC_CREDENTIAL_ID>"}`. The prototype refuses unverified/commercial tenants; nonmatching project/purpose; unknown scopes; expired/revoked tokens; cross-tenant jobs; invalid/duplicate-key JSON; arbitrary fields or commands; over-limit requests; mismatched body on replay; stale fence/lease; wrong result. Retrying an exact submit returns current state, not old READY state. Exact completion replay is not a new completion.

### Bounds

**V2 emergency control-plane correction.** Independent V1 review found two real local HTTP failures: saturating the steward's ordinary audit budget or the shared ordinary budget prevented authenticated STOP/revoke. V2 checks the exact emergency route, server-recorded intact and unexpired steward credential (correct tenant, project and admin scope), and exact typed valid emergency body before using a separate monotone control path. Only valid authenticated STOP and revoke may avoid ordinary traffic budgets. Invalid/wrong-scope/expired/revoked/malformed requests fall through ordinary limits without a state change. Provision, audit and all worker routes retain ordinary limits. STOP is sticky and credential revocation is monotone; repeat requests return the same status but add no transition audit or new work. The maximum credential count bounds unique revoke transitions. This is an application-level budget fix, not a network availability guarantee.

24 ordinary authorized requests per credential per 60 seconds; 256 ordinary routed attempts per 60 seconds; max body 4096 bytes; 16 jobs and 128 request receipts per tenant; 32 issued credentials; last 512 metadata-only audit events; credential TTL 1–900 seconds; 30-second synthetic lease. No third-party execution. Scope and job state changes are serialized by a process lock and server monotonic clock. HTTP server is sequential, intended for a bounded local demo, not denial-of-service resistant production. A socket timeout or slow connection can still delay emergency access; independent availability, bounded request handling and a production-separated authenticated emergency channel are unproven. TLS, durable nonrollback state/CAS and crash recovery remain mandatory HOLD gates. Transport rejections are bounded by body/header parsing and audit retention, not an internet-facing DDoS protection scheme. Real retries of externally side-effecting jobs are excluded: this demo may reclaim only a deterministic synthetic sum. No unbounded autonomous self-modification.

## Next safe gate before any real use

Independent security/reliability review and reproduction; real nonprofit legal verification and project-purpose review with reasonable appeal/correction/remediation, anti-discrimination, bounded retention, no mass surveillance, audited role separation and withdrawal; production authenticated workload identity (e.g. reviewed service-to-service TLS, secure keys/rotation), durable atomic journal/unique constraints/CAS, trusted time and restart/rollback/crash recovery, authenticated current-head and receipt reconciliation, real rate limits and security monitoring, private reporting route, rights and applicable law/platform terms. All real-world side effects, spending, sensitive information, physical control, legal decisions and public deployment remain separate authorization and safety gates. Software cannot guarantee or prevent all offline misuse; governance, independent review, monitoring proportionate to risk, and revocation are necessary. No agency, perpetual availability, funding, partnership or benefit is asserted.

## ภาษาไทย — จุดประสงค์และวิธีทดลอง

4Peace เสนอ API สำหรับ **ระบบของเราเอง** เพื่อให้ AI ขององค์กรสาธารณประโยชน์ที่ผ่านการตรวจสอบแล้วทำงานประจำที่ได้รับอนุญาตได้โดยไม่ต้องขออนุมัติซ้ำทุกครั้ง ผู้รับผิดชอบที่มีอำนาจตามกฎหมายรับรององค์กร/โครงการ/วัตถุประสงค์ครั้งแรก กำหนดสิทธิ์เฉพาะงานและเวลาหมดอายุ และสั่ง STOP หรือเพิกถอนสิทธิ์ได้ตลอดเวลา ยึดมั่นในเมตตา ความปลอดภัย และความรับผิดชอบต่อทุกชีวิต ไม่อนุญาตนำสิทธิ์เฉพาะองค์กรไม่แสวงกำไรไปใช้เพื่อผลประโยชน์ส่วนตัว เชิงพาณิชย์ หรือเพื่อหลบข้อกำหนดของผู้ให้บริการอื่น

ทดลองด้วย `python demo.py`, `python emergency_demo.py` และ `python -m unittest -v test_api.py test_emergency.py` เท่านั้น: V2 แก้กรณีงบจำนวนคำขอปกติเต็มแล้วบล็อก STOP หรือเพิกถอนสิทธิ์; อนุญาตเฉพาะคำสั่งหยุด/เพิกถอนที่ผู้ดูแลที่ยังมีสิทธิ์ส่งพร้อมข้อมูลถูกต้อง คำขออื่นยังถูกจำกัดตามปกติ ไม่รับประกันความพร้อมใช้งานหากเครือข่ายขัดข้อง: เซิร์ฟเวอร์ HTTP เปิดเฉพาะ 127.0.0.1 ในเครื่องเดียว ใช้ข้อมูลสมมติและรหัสสุ่มชั่วคราว ไม่แสดงรหัสลับ ไม่เปิดพอร์ตสาธารณะ ไม่สมัครบัญชี ไม่จ่ายเงิน ไม่ส่งข้อมูลออกภายนอก และไม่เก็บข้อมูลจริง งานตัวอย่างคำนวณผลรวมตัวเลขที่ตรวจสอบได้เท่านั้น ยังไม่ใช่ระบบใช้งานจริงหรือการขึ้นทะเบียนองค์กร ต้องให้ผู้ตรวจอิสระตรวจทานและยืนยันสิทธิ์ กฎหมาย ความปลอดภัย การเก็บข้อมูลอย่างจำกัด กระบวนการอุทธรณ์/แก้ไข และระบบหยุดงานที่เชื่อถือได้ก่อนนำไปใช้จริง
