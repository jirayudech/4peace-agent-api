# Synthetic mission-budget demo

Run the original, independently reviewed local JavaScript example:

```sh
node examples/mission_budget_demo.js
```

No package, payment provider, wallet service or external network is required. The example uses fictional organizations, projects, actors and nontransferable integer workload units. These simulated units are not money, fiat, cryptocurrency, blockchain assets or redeemable balances. The demo has zero real spending authority and performs no external actions.

## Demonstrated scope

The model restricts work to approved organizations and project purposes, binds each request to a canonical order and meter cap, separates tenants and simulated agent/steward roles, and checks deduplication, budget limits, revocation and STOP. A reconciliation with a confirmed NO_CHARGE outcome is applied once. An accepted meter amount above the reserve remains on HOLD for dispute handling rather than automatically debiting another budget.

The author evaluation passed 89/89 declared cases, reproduced by a separate execution of the same harness. An independent evaluation passed 23/23 declared cases (15 original adversarial cases and eight novel cases). These are bounded local synthetic results, not production guarantees.

## Production and financial HOLD

This is an in-memory simulation, not an authenticated service, durable accounting journal, concurrent transaction system, regulated custody provider, or operational payment mechanism. Roles are modelled, not production identity/authentication boundaries. Durable crash recovery, concurrency, provider settlement and independent reconciliation, access controls, legal review and accountable financial oversight remain unproven or not implemented.

Do not connect the demo to real funds, payment keys, bank accounts, crypto wallets, credentials, donors, recipients or external systems. No fundraising, crowdfunding, payment link or actual financial service is provided. The nonprofit-only license and FINANCE_GOVERNANCE.md remain applicable; all real finance is on HOLD pending lawful provider, accounting, legal, board and safety review.
