# Synthetic clearing and netting demo

Run the exact independently reviewed original source locally:

```sh
node examples/clearing_netting_demo.js
```

No package, chain, wallet, provider account, key, network request, cryptocurrency, or actual payment is involved. This is a standalone synthetic demonstration using fictional units that have no cash value and confer no financial authority.

## Actual local evidence

The author test harness passed 108/108 declared cases. Independent review passed 47/47 declared cases, including 34 previously defined adversarial cases and 13 novel cases. The final narrow repair normalized recursively ordered plain JSON data, including equivalent object-key order, and rejected hidden descriptor and `toJSON` cap-manipulation cases. These bounded results do not constitute production security certification.

The fixed scenario admitted 120 fictional operations, voided one, and retained 119 individual records. It modelled six epoch commitments while preserving a total of 352 fictional units (180 in group A and 172 in group B). Comparing 119 individual records with six modelled epoch commitments yields about 19.8 times fewer commitments. **This is a synthetic record-count comparison, not measured gas, fee, throughput or financial savings.**

## Documentation-only network research

These are possible research directions, not recommended purchases, transaction instructions or deployed integrations:

- [Polygon PoS architecture](https://docs.polygon.technology/pos/overview): EVM-compatible execution and Ethereum checkpoint anchoring. The [official token documentation](https://docs.polygon.technology/pos/reference/rpc-endpoints) identifies POL as its fee token; actual gas and finality require separate measurement.
- [Base micropayments and x402](https://docs.base.org/get-started/accept-payments): the documented Base Sepolia clearing model uses shared deposits and periodical netting. The documented minimum per-request price is a service charge, not a measurement of network fees; test-network documentation does not establish main-network availability, eligibility or cost.
- [Arbitrum gas and fees](https://docs.arbitrum.io/how-arbitrum-works/deep-dives/gas-and-fees): execution and estimated parent-chain data costs both contribute to fees.
- [OP Mainnet fee documentation](https://docs.optimism.io/op-stack/transactions/fees): execution, data-posting and applicable operator fees must be considered.

No network was called, no account was created and no transaction was submitted. A fair future comparison would include actual settlement and off-chain costs, security, reliability, custody, legal eligibility and resources, not just nominal transaction counts or promotional prices.

## Production and real finance HOLD

This is an in-memory mock, not a real signature, identity, custody, multicurrency settlement, or financial authorization system. The controller and tenant actors are fixtures. STOP and revocation operate only in-process; post-close refunds require accountable reconciliation. The reviewed code does not provide generic security against arbitrary live JavaScript Proxy objects. A future transport must first parse bounded strict JSON bytes, reject duplicate keys and excessive nesting/depth and validate schemas before any state change.

Real workload authentication, permitted providers, legal and accounting review, durable nonrollback state, atomic journal/CAS, concurrency, settlement and recovery, privacy and independent safety testing remain separate prerequisites. Do not use this example for real payments, keys, assets, financial custody, fundraising, or external actions. No public service or payment link exists. FINANCE_GOVERNANCE.md, ACCESS_POLICY.md and the nonprofit-only LICENSE remain applicable.
