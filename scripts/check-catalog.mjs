#!/usr/bin/env node
// Validates catalog/signals.json, catalog/lenses.json and catalog/sources.md.
// Usage: node scripts/check-catalog.mjs [--dir <catalog dir>]
// Exit 0 when valid; exit 1 and one line per problem otherwise. Zero dependencies.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SEVERITIES = ['P0', 'P1', 'P2', 'P3'];
const SIGNAL_TEXT_FIELDS = ['title', 'check', 'fix', 'evidence'];
const LENS_TEXT_FIELDS = ['name', 'question', 'evidence'];
const ID_PATTERN = /^UX-[A-Z0-9]+-\d+$/;
const WCAG_PATTERN = /^\d\.\d\.\d{1,2}$/;
const LENS_ID_PATTERN = /^(L[1-8]|journey)$/;
const REQUIRED_LENSES = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'journey'];

function readJson(file, problems, label) {
  if (!existsSync(file)) {
    problems.push(`${label}: arquivo não encontrado (${file})`);
    return null;
  }
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    problems.push(`${label}: JSON inválido (${err.message})`);
    return null;
  }
}

// sources.md: each "## key" heading starts an entry; the entry needs a "- Link: https://..." line.
export function parseSourceKeys(markdown) {
  const entries = new Map();
  let current = null;
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^##\s+(\S+)\s*$/.exec(line);
    if (heading) {
      current = { key: heading[1], link: null };
      entries.set(current.key, current);
      continue;
    }
    const link = /^-\s*Link:\s*(https?:\/\/\S+)\s*$/.exec(line);
    if (link && current) current.link = link[1];
  }
  return entries;
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function checkCatalog(dir) {
  const problems = [];
  const lensesFile = join(dir, 'lenses.json');
  const signalsFile = join(dir, 'signals.json');
  const sourcesFile = join(dir, 'sources.md');

  const lenses = readJson(lensesFile, problems, 'lenses.json');
  const signals = readJson(signalsFile, problems, 'signals.json');
  let sources = new Map();
  if (existsSync(sourcesFile)) sources = parseSourceKeys(readFileSync(sourcesFile, 'utf8'));
  else problems.push(`sources.md: arquivo não encontrado (${sourcesFile})`);

  for (const [key, entry] of sources) {
    if (!entry.link) problems.push(`sources.md[${key}]: falta a linha "- Link: https://..."`);
  }

  const lensIds = new Set();
  if (lenses !== null) {
    if (!Array.isArray(lenses)) problems.push('lenses.json: a raiz deve ser um array');
    else {
      lenses.forEach((lens, i) => {
        const where = `lenses.json[${lens && lens.id ? lens.id : '#' + i}]`;
        if (!isObject(lens)) return problems.push(`${where}: item não é objeto`);
        if (typeof lens.id !== 'string' || !LENS_ID_PATTERN.test(lens.id)) problems.push(`${where} id: deve ser L1..L8 ou journey`);
        else if (lensIds.has(lens.id)) problems.push(`${where} id: duplicado`);
        else lensIds.add(lens.id);
        if (typeof lens.slug !== 'string' || !lens.slug) problems.push(`${where} slug: ausente`);
        if (typeof lens.agent !== 'string' || !lens.agent || lens.agent.endsWith('.md')) problems.push(`${where} agent: informe o nome do arquivo em agents/ sem .md`);
        for (const f of LENS_TEXT_FIELDS) if (!isObject(lens[f])) problems.push(`${where} ${f}: ausente ou não é objeto {en, pt-BR}`);
      });
      for (const required of REQUIRED_LENSES) {
        if (!lensIds.has(required)) problems.push(`lenses.json: lente ${required} ausente`);
      }
    }
  }

  if (signals !== null) {
    if (!Array.isArray(signals)) problems.push('signals.json: a raiz deve ser um array');
    else {
      const seen = new Set();
      signals.forEach((s, i) => {
        const where = `signals.json[${s && s.id ? s.id : '#' + i}]`;
        if (!isObject(s)) return problems.push(`${where}: item não é objeto`);
        if (typeof s.id !== 'string' || !ID_PATTERN.test(s.id)) problems.push(`${where} id: formato esperado UX-XXX-n`);
        else if (seen.has(s.id)) problems.push(`${where} id: duplicado`);
        else seen.add(s.id);
        if (typeof s.lens !== 'string' || !lensIds.has(s.lens)) problems.push(`${where} lens: "${s.lens}" não existe em lenses.json`);
        if (!SEVERITIES.includes(s.severity)) problems.push(`${where} severity: "${s.severity}" fora de ${SEVERITIES.join('/')}`);
        for (const f of SIGNAL_TEXT_FIELDS) if (!isObject(s[f])) problems.push(`${where} ${f}: ausente ou não é objeto {en, pt-BR}`);
        if (s.wcag !== undefined && (typeof s.wcag !== 'string' || !WCAG_PATTERN.test(s.wcag))) problems.push(`${where} wcag: formato esperado N.N.N`);
        if (typeof s.since !== 'string' || !s.since) problems.push(`${where} since: ausente`);
        if (!Array.isArray(s.sources) || s.sources.length === 0) problems.push(`${where} sources: deve ser um array não vazio`);
        else {
          for (const ref of s.sources) {
            const key = typeof ref === 'string' ? ref.split('#')[0] : '';
            if (!sources.has(key)) problems.push(`${where} sources: "${ref}" não existe em sources.md`);
          }
        }
      });
    }
  }
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf('--dir');
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = i >= 0 && args[i + 1] ? resolve(args[i + 1]) : resolve(here, '..', 'catalog');
  const problems = checkCatalog(dir);
  if (problems.length) {
    for (const p of problems) console.error(p);
    console.error(`check-catalog: ${problems.length} problema(s)`);
    process.exit(1);
  }
  const count = JSON.parse(readFileSync(join(dir, 'signals.json'), 'utf8')).length;
  console.log(`check-catalog: ok (${count} sinais)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
