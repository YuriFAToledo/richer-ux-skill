import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EXAMPLE_DISTRIBUTION, mulberry32, samplePersonas, seedToUint32, validateDistribution, weightedPick } from '../scripts/sample-personas.mjs';
import { validate } from './helpers/mini-schema.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const personaSchema = JSON.parse(readFileSync(path.join(ROOT, 'schemas', 'persona.schema.json'), 'utf8'));

test('same seed gives the same personas, byte for byte', () => {
  const a = JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 6, 42));
  const b = JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 6, 42));
  assert.equal(a, b);
});

test('different seeds give different draws', () => {
  const a = JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 8, 1));
  const b = JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 8, 2));
  assert.notEqual(a, b);
});

test('string seeds are deterministic and hash to a stable uint32', () => {
  assert.equal(seedToUint32('release-2026-01'), seedToUint32('release-2026-01'));
  assert.notEqual(seedToUint32('a'), seedToUint32('b'));
  const a = JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 3, 'release-2026-01'));
  assert.equal(a, JSON.stringify(samplePersonas(EXAMPLE_DISTRIBUTION, 3, 'release-2026-01')));
});

test('mulberry32 is deterministic and stays in [0, 1)', () => {
  const r1 = mulberry32(123);
  const r2 = mulberry32(123);
  for (let i = 0; i < 1000; i++) {
    const x = r1();
    assert.equal(x, r2());
    assert.ok(x >= 0 && x < 1);
  }
});

test('the first persona does not change when more personas are requested', () => {
  const three = samplePersonas(EXAMPLE_DISTRIBUTION, 3, 9);
  const six = samplePersonas(EXAMPLE_DISTRIBUTION, 6, 9);
  assert.deepEqual(six.slice(0, 3), three);
});

test('weighted draws follow the declared weights', () => {
  const rand = mulberry32(5);
  const counts = { a: 0, b: 0 };
  for (let i = 0; i < 4000; i++) counts[weightedPick({ a: 0.8, b: 0.2 }, rand)]++;
  assert.ok(counts.a > 3000 && counts.a < 3400, `a=${counts.a}`);
  assert.equal(weightedPick({ only: 0, other: 1 }, () => 0), 'other');
});

test('every sampled persona validates against persona.schema.json', () => {
  for (const p of samplePersonas(EXAMPLE_DISTRIBUTION, 10, 'schema-check')) {
    const errors = validate(personaSchema, p);
    assert.deepEqual(errors, [], `${p.id}: ${errors.join('; ')}`);
  }
});

test('the schema rejects personas with free-form personality adjectives or a missing label', () => {
  const p = samplePersonas(EXAMPLE_DISTRIBUTION, 1, 1)[0];
  assert.notDeepEqual(validate(personaSchema, { ...p, label: 'real user' }), []);
  assert.notDeepEqual(validate(personaSchema, { ...p, personality: 'curious and impatient' }), []);
  assert.notDeepEqual(validate(personaSchema, { ...p, perturbations: ['shouting'] }), []);
  assert.notDeepEqual(validate(personaSchema, { ...p, sampling: { method: 'drawn' } }), []);
});

test('invalid distributions are rejected with a reason', () => {
  assert.ok(validateDistribution({}).length > 0);
  assert.ok(validateDistribution({ base: { role: 'r', goal: 'g', start_point: 's' }, traits: { t: { x: -1 } } }).length > 0);
  assert.throws(() => samplePersonas({ base: {}, traits: {} }, 2, 1), /invalid distribution/);
  assert.throws(() => samplePersonas(EXAMPLE_DISTRIBUTION, 0, 1), /n must be/);
});

test('CLI: same --seed prints identical JSON on two runs', () => {
  const run = () => execFileSync('node', [path.join(ROOT, 'scripts', 'sample-personas.mjs'), '--n', '4', '--seed', '42'], { encoding: 'utf8' });
  const a = run();
  assert.equal(a, run());
  const parsed = JSON.parse(a);
  assert.equal(parsed.seed, 42);
  assert.equal(parsed.personas.length, 4);
});
