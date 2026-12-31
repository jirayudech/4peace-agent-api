# Scheduler handoff demo — synthetic only

This example demonstrates an offline, single-job SQLite lease and reconciliation workflow with a separate local control anchor. It uses fictional worker labels, artifact digest, destination and evidence identifiers. It performs no external submissions, scheduling, account access, payment, or production authorization.

## Run the isolated demo

Review the source first. In a permitted environment with Python 3 and its standard-library SQLite support, run:

```sh
python3 examples/scheduler_handoff_demo.py
```

The program creates disposable synthetic databases beneath the system temporary directory, runs the included tests, prints a JSON receipt, and removes its temporary directory. Do not run it against a real queue or substitute real credentials, identifiers, or evidence.

Exact source SHA-256: `1a03756cefd30dbda62daf0f04d1b0d17bc7db6d9de9bc4cc81bdcefb141730d` (17,693 bytes, including terminal LF).

## Evidence and scope

- Author verified the portable version's 85/85 disk assertions twice. A separate authorized execution of the portable source also passed all 85 assertions (SQLite 3.55.0, roughly 108 ms, isolated temporary data removed).
- The independent reviewer ran 52/52 additional assertions using the same logic with attached in-memory SQLite databases. This is independent logic evidence, not an independent on-disk rerun. Portability adjustment replaces only the temporary-directory root; no logic changes.
- Earlier failure cases corrected: Boolean and floating-point token aliases, caller-supplied proof authority and false terminal release, impossible lease expiry, and missed clock high-water observations on denied requests. Tests include STOP, stale fence, replay, unknown outcomes, rollback rejection and terminal evidence.

## Not production-ready

This is a bounded, local synthetic demonstration, not a distributed scheduler, trust service, or proof of external idempotency. A separate local anchor can detect stale job-only snapshots but cannot guarantee recovery from simultaneous rollback of both databases. Trusted clock/identity, genuine signer or controller authority, durable cross-host fencing, power-loss behavior, transactional external effects, external outcome reconciliation, and real authorization remain unverified. A missing heartbeat is not permission to resubmit. Never use a synthetic proof to publish, spend, or execute work externally. Preserve the existing repository license and nonprofit use conditions.

No real external action, expenditure, or deployment is claimed.
