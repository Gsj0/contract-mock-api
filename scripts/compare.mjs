#!/usr/bin/env node
// Runs the same six clients against a lenient mock and a strict one, and writes
// results/report.md. The question it answers: which broken client does each mock catch?
import { writeFileSync, mkdirSync } from 'node:fs';
import { startMock } from '../src/mock.mjs';
import { clients } from '../src/clients.mjs';

async function runAll(mode) {
  const mock = await startMock({ mode });
  const rows = [];
  try {
    for (const client of clients) {
      const result = await client.run(mock.url);
      rows.push({ name: client.name, broken: client.broken, what: client.what, ...result, caught: client.broken && !result.ok });
    }
  } finally {
    await mock.close();
  }
  return rows;
}

const lenient = await runAll('lenient');
const strict = await runAll('strict');

const lines = [
  '# Mock strictness against the same six clients',
  '',
  '| client | what it gets wrong | lenient: status | lenient: caught | strict: status | strict: caught |',
  '| --- | --- | --- | --- | --- | --- |',
];
for (let i = 0; i < lenient.length; i += 1) {
  const l = lenient[i];
  const s = strict[i];
  lines.push(`| ${l.name} | ${l.broken ? l.what : 'nothing, it is correct'} | ${l.status} | ${l.caught ? 'yes' : 'no'} | ${s.status} | ${s.caught ? 'yes' : 'no'} |`);
}

const broken = clients.filter((c) => c.broken).length;
const lenientCaught = lenient.filter((r) => r.caught).length;
const strictCaught = strict.filter((r) => r.caught).length;
lines.push(
  '',
  `Broken clients: ${broken}`,
  '',
  `Caught by the lenient mock: ${lenientCaught}/${broken}`,
  '',
  `Caught by the strict mock: ${strictCaught}/${broken}`,
  '',
  'A broken client is "caught" when the mock rejects it and the client notices.',
  '',
);

mkdirSync(new URL('../results/', import.meta.url), { recursive: true });
writeFileSync(new URL('../results/report.md', import.meta.url), lines.join('\n'));
console.log(lines.join('\n'));
