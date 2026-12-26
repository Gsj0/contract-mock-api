# A mock API that validates the contract, because mine did not

Five of the six clients in this repo are broken: a missing required field, a string sent as a number, a currency outside the enum, an id in the wrong format, a cancel without a reason. Against a lenient mock, **0 of 5** were caught. Against a strict mock built from the same contract, **5 of 5** were.

That is the whole project. A mock that answers 200 to anything is a test fixture that cannot fail, and a suite full of them reports success for clients that would break against the real API.

## What is here

- `contract.json` - four routes of an orders API: health, get order, create order, cancel order, each with the request shape it accepts.
- `src/schema.mjs` - a validator with no dependencies: required fields, types, enums, patterns, array sizes, and unknown fields.
- `src/mock.mjs` - the mock server. `mode: 'strict'` validates the request against the contract and answers 400 with the field names; `mode: 'lenient'` answers 2xx whatever it is given. It records every request and can inject a one-shot fault (a 500, a body that is not the contract) on any route.
- `src/clients.mjs` - six clients, one correct and five broken, each written the way a real client would be.
- `scripts/compare.mjs` - runs all six against both modes and writes `results/report.md`.
- `test/mock.test.mjs` - 10 `node:test` tests for the mock and the validator.

No external service is called. The mock listens on 127.0.0.1 on an ephemeral port, and every request in the tests is to that local server.

## The comparison

From `results/report.md` on this machine:

| client | what it gets wrong | lenient: status | lenient: caught | strict: status | strict: caught |
| --- | --- | --- | --- | --- | --- |
| create-order-correct | nothing, it is correct | 201 | no | 201 | no |
| create-order-missing-field | drops customer_id, still expects 201 | 201 | no | 400 | yes |
| create-order-wrong-type | sends customer_id as a number | 201 | no | 400 | yes |
| create-order-bad-enum | sends currency GBP, which the contract does not allow | 201 | no | 400 | yes |
| get-order-bad-id | asks for order 123 instead of ord_123 | 200 | no | 400 | yes |
| cancel-order-no-reason | cancels without the reason the contract requires | 200 | no | 400 | yes |

Broken clients: 5. Caught by the lenient mock: 0/5. Caught by the strict mock: 5/5.

The 400 bodies name the field, which is the difference between "the test failed" and "the test failed because `$.customer_id is required`". A mock that only returns a status code sends you back to the client code to guess.

## How to run it

```bash
npm test                  # 10 tests, no dependencies to install
node scripts/compare.mjs  # writes results/report.md
```

## What this does not do

- The contract is a JSON file I wrote, not an OpenAPI document. A real project would generate the mock from the spec so the two cannot drift.
- Four routes, one resource. This shows the strictness question, not a full API.
- No state. Every response is the stub in the contract, so a test that creates an order cannot then read it back.
- The validator is deliberately small: no `oneOf`, no formats beyond a regex, no request headers.
- Injected faults are one-shot and configured in code, not selected per test at runtime.

## Links

- Repository: https://github.com/Gsj0/contract-mock-api
- Tags: #QA #Testing #APITesting #Mocking
- Write-up: https://dev.to/usifz/my-mock-api-passed-five-broken-clients-then-failed-all-five-4kal
- Bluesky: https://bsky.app/profile/usifz.bsky.social/post/3n5kxyn5unk27
- X post: pending (X is quiet this week)
