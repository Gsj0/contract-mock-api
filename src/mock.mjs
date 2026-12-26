// A mock API built from contract.json. In strict mode it validates the request against
// the contract before answering; in lenient mode it answers 2xx whatever it is given.
// That switch is the whole point: a lenient mock cannot fail a broken client.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { validateBody, validateParams } from './schema.mjs';

export function loadContract(path = new URL('../contract.json', import.meta.url)) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function matchPath(pattern, actual) {
  const p = pattern.split('/').filter(Boolean);
  const a = actual.split('/').filter(Boolean);
  if (p.length !== a.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i += 1) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      if (!raw) return resolve(null);
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve('__INVALID_JSON__');
      }
    });
  });
}

export async function startMock({ contract = loadContract(), mode = 'strict', faults = [], port = 0 } = {}) {
  const requests = [];
  const pendingFaults = [...faults];

  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const body = await readBody(req);
    const record = { method: req.method, path: url.pathname, body, status: null };
    requests.push(record);

    const send = (status, payload) => {
      record.status = status;
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    // A fault is a response the client has to survive: a 500, a body that is not the contract.
    const fault = pendingFaults.find((f) => f.method === req.method && f.path === url.pathname);
    if (fault) {
      pendingFaults.splice(pendingFaults.indexOf(fault), 1);
      return send(fault.status ?? 500, fault.body ?? { error: 'internal error' });
    }

    let route = null;
    let params = null;
    for (const candidate of contract.routes) {
      if (candidate.method !== req.method) continue;
      const matched = matchPath(candidate.path, url.pathname);
      if (matched) { route = candidate; params = matched; break; }
    }
    if (!route) return send(404, { error: 'no route in the contract', path: url.pathname });

    if (body === '__INVALID_JSON__') return send(400, { errors: ['request body is not valid JSON'] });

    if (mode === 'strict') {
      const errors = [
        ...validateParams(params, route.request?.params),
        ...validateBody(body, route.request?.body),
      ];
      if (errors.length > 0) return send(400, { errors });
    }

    return send(route.response.status, route.response.body);
  });

  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve));
  const { port: actualPort } = server.address();
  return {
    url: `http://127.0.0.1:${actualPort}`,
    requests,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}
