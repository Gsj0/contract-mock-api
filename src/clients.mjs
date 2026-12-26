// Six clients, five of them broken in a way a real test suite should catch.
// Each returns what it did and whether it thought the call succeeded.
const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export const clients = [
  {
    name: 'create-order-correct',
    broken: false,
    what: 'a valid create',
    async run(base) {
      const res = await post(`${base}/orders`, { customer_id: 'cus_001', items: [{ sku: 'SKU-A', quantity: 1 }], currency: 'USD' });
      return { status: res.status, ok: res.status === 201 };
    },
  },
  {
    name: 'create-order-missing-field',
    broken: true,
    what: 'drops customer_id, still expects 201',
    async run(base) {
      const res = await post(`${base}/orders`, { items: [{ sku: 'SKU-A', quantity: 1 }] });
      return { status: res.status, ok: res.status === 201 };
    },
  },
  {
    name: 'create-order-wrong-type',
    broken: true,
    what: 'sends customer_id as a number',
    async run(base) {
      const res = await post(`${base}/orders`, { customer_id: 1, items: [{ sku: 'SKU-A' }] });
      return { status: res.status, ok: res.status === 201 };
    },
  },
  {
    name: 'create-order-bad-enum',
    broken: true,
    what: 'sends currency GBP, which the contract does not allow',
    async run(base) {
      const res = await post(`${base}/orders`, { customer_id: 'cus_002', items: [{ sku: 'SKU-B' }], currency: 'GBP' });
      return { status: res.status, ok: res.status === 201 };
    },
  },
  {
    name: 'get-order-bad-id',
    broken: true,
    what: 'asks for order 123 instead of ord_123',
    async run(base) {
      const res = await fetch(`${base}/orders/123`);
      return { status: res.status, ok: res.status === 200 };
    },
  },
  {
    name: 'cancel-order-no-reason',
    broken: true,
    what: 'cancels without the reason the contract requires',
    async run(base) {
      const res = await post(`${base}/orders/ord_100/cancel`, {});
      return { status: res.status, ok: res.status === 200 };
    },
  },
];
