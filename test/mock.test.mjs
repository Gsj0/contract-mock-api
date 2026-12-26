import test from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from '../src/mock.mjs';
import { validate, validateBody } from '../src/schema.mjs';

const post = (url, body) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

test('strict mode rejects a body that is missing a required field and names it', async () => {
  const mock = await startMock({ mode: 'strict' });
  try {
    const res = await post(`${mock.url}/orders`, { items: [{ sku: 'SKU-A' }] });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.errors.some((e) => e.includes('customer_id')), JSON.stringify(body.errors));
  } finally {
    await mock.close();
  }
});

test('lenient mode accepts the same broken body', async () => {
  const mock = await startMock({ mode: 'lenient' });
  try {
    const res = await post(`${mock.url}/orders`, { items: [{ sku: 'SKU-A' }] });
    assert.equal(res.status, 201);
  } finally {
    await mock.close();
  }
});

test('strict mode rejects a value outside the enum', async () => {
  const mock = await startMock({ mode: 'strict' });
  try {
    const res = await post(`${mock.url}/orders`, { customer_id: 'cus_001', items: [{}], currency: 'GBP' });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.errors.some((e) => e.includes('GBP')), JSON.stringify(body.errors));
  } finally {
    await mock.close();
  }
});

test('strict mode rejects a path parameter that does not match the pattern', async () => {
  const mock = await startMock({ mode: 'strict' });
  try {
    const res = await fetch(`${mock.url}/orders/123`);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.errors.some((e) => e.includes('ord_[0-9]{3}')), JSON.stringify(body.errors));
  } finally {
    await mock.close();
  }
});

test('a route outside the contract is a 404 in both modes', async () => {
  for (const mode of ['lenient', 'strict']) {
    const mock = await startMock({ mode });
    try {
      const res = await fetch(`${mock.url}/nope`);
      assert.equal(res.status, 404);
    } finally {
      await mock.close();
    }
  }
});

test('a body that is not JSON is a 400, not a crash', async () => {
  const mock = await startMock({ mode: 'lenient' });
  try {
    const res = await fetch(`${mock.url}/orders`, { method: 'POST', body: '{not json' });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.ok(body.errors[0].includes('not valid JSON'));
  } finally {
    await mock.close();
  }
});

test('an injected fault answers once and then the route behaves again', async () => {
  const mock = await startMock({ mode: 'strict', faults: [{ method: 'GET', path: '/orders/ord_100', status: 503, body: { error: 'down' } }] });
  try {
    const first = await fetch(`${mock.url}/orders/ord_100`);
    assert.equal(first.status, 503);
    const second = await fetch(`${mock.url}/orders/ord_100`);
    assert.equal(second.status, 200);
  } finally {
    await mock.close();
  }
});

test('every request is recorded with the status the mock returned', async () => {
  const mock = await startMock({ mode: 'strict' });
  try {
    await fetch(`${mock.url}/health`);
    await post(`${mock.url}/orders`, {});
    assert.equal(mock.requests.length, 2);
    assert.deepEqual(mock.requests.map((r) => r.status), [200, 400]);
    assert.equal(mock.requests[0].path, '/health');
  } finally {
    await mock.close();
  }
});

test('validateBody reports a field the contract does not know', () => {
  const errors = validateBody({ customer_id: 'cus_001', surprise: true }, {
    required: ['customer_id'],
    properties: { customer_id: { type: 'string' } },
  });
  assert.ok(errors.some((e) => e.includes('surprise')), JSON.stringify(errors));
});

test('validate handles arrays, enums and patterns', () => {
  assert.deepEqual(validate([], { type: 'array', minItems: 1 }), ['$ must have at least 1 item(s), got 0']);
  assert.deepEqual(validate('x', { type: 'string', enum: ['a', 'b'] }), ['$ must be one of a, b, got "x"']);
  assert.deepEqual(validate(5, { type: 'string' }), ['$ must be a string']);
});
