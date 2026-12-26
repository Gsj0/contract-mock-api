# Mock strictness against the same six clients

| client | what it gets wrong | lenient: status | lenient: caught | strict: status | strict: caught |
| --- | --- | --- | --- | --- | --- |
| create-order-correct | nothing, it is correct | 201 | no | 201 | no |
| create-order-missing-field | drops customer_id, still expects 201 | 201 | no | 400 | yes |
| create-order-wrong-type | sends customer_id as a number | 201 | no | 400 | yes |
| create-order-bad-enum | sends currency GBP, which the contract does not allow | 201 | no | 400 | yes |
| get-order-bad-id | asks for order 123 instead of ord_123 | 200 | no | 400 | yes |
| cancel-order-no-reason | cancels without the reason the contract requires | 200 | no | 400 | yes |

Broken clients: 5

Caught by the lenient mock: 0/5

Caught by the strict mock: 5/5

A broken client is "caught" when the mock rejects it and the client notices.
