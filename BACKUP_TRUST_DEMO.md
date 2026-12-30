# Backup trust and replica restore demonstrations

These two original locally runnable 4Peace examples explore separate aspects of the resilience of authorized nonprofit infrastructure.

```sh
node examples/replica_restore_demo.js
node examples/signed_manifest_demo.js
```

No external network, account, storage provider or package is required. The signed-manifest example uses Node's built-in cryptography and ephemeral synthetic Ed25519 keys in memory; it does not export or print keys.

## Bounded independent evidence

- **Replica restore V2:** 71/71 author tests and 16/16 additional independent tests (87/87 combined declared cases), using two fictional assets totaling 22 bytes. It verifies content size and digest against an immutable, trusted fixture manifest; one modeled unavailable replica and one corrupt replica can be replaced by a verified third copy; all missing or incomplete copies fail closed. It does not expose partial output.
- **Signed manifest preflight:** 40/40 author tests and 19/19 additional independent tests (59/59 combined declared cases), exercising actual ephemeral signature generation and verification over synthetic manifests, pinned fixture keys and distinct role thresholds. No keys are exported or printed. This is not a real PKI, nonprofit verification or financial authorization mechanism.

These results demonstrate small, bounded local tests, not deployed services or actual independent fault domains. Separately, an authorized versioned archive of the public 4Peace source was backed up and verified. That archive is not a production secure store and does not prove the synthetic design provides real distributed availability.

## Integrity, availability and privacy

A hash or a signature verifies particular bytes or a particular commitment under an appropriate trust model; it cannot reconstruct missing files. Replication, actual fault-domain independence, retention and restore testing remain necessary.

The [IPFS privacy documentation](https://docs.ipfs.tech/concepts/privacy-and-encryption/) explains why provider and content metadata may be public even though traffic is encrypted. Its [persistence documentation](https://docs.ipfs.tech/concepts/persistence/) distinguishes retained pinned content from evictable cache. A file's retrievability still depends on reachable providers. [Ethereum storage strategies](https://ethereum.org/developers/docs/data-availability/blockchain-data-storage-strategies/) likewise distinguish integrity from availability and explain that some data, such as blobs, is retained only for a limited period.

Private backups should instead use approved, established encryption tooling with accountable access, separated failure domains, verified key recovery, versioned/offline custody and regular actual restore tests. Never publish sensitive content, identifying metadata, keys or predictable private-data commitments on a public network. A non-sensitive public aggregate commitment could be considered only with separate authorization. Neither example implements private encrypted storage, public IPFS pinning, blockchain transactions or a secure external protocol.

## Production HOLD

No real identity enrollment, authentication, durable trust state, independent root/key rotation, expiry policy, authenticated transport, strict duplicate-key and depth-limited wire parsing, consensus, durable transactional restore, TUF/in-toto compliance or operational custody is established. The local role and roster fixtures are not authorization to act. Do not use these examples for actual private files, financial transactions, external or physical actions or production deployment. Independent security, privacy and governance review of a real implementation and a tested safe rollback/STOP path remain mandatory.

The provisional nonprofit-only LICENSE and ACCESS_POLICY.md apply. No additional fees or public live services are involved in these demonstrations.
