#!/usr/bin/env node
// Fails if any bilingual field of the catalog (signals and lenses) lacks a non-empty `en` or `pt-BR`.
// Usage: node scripts/check-i18n.mjs [--dir <catalog dir>]
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const LANGS = ['en', 'pt-BR'];
const SIGNAL_FIELDS = ['title', 'check', 'fix', 'evidence'];
const LENS_FIELDS = ['name', 'question', 'evidence'];

function load(file, problems) {
  if (!existsSync(file)) {
    problems.push(`${file}: arquivo não encontrado`);
    return [];
  }
  try {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    if (!Array.isArray(data)) {
      problems.push(`${file}: a raiz deve ser um array`);
      return [];
    }
    return data;
  } catch (err) {
    problems.push(`${file}: JSON inválido (${err.message})`);
    return [];
  }
}

function checkFields(label, item, fields, problems) {
  for (const field of fields) {
    const value = item[field];
    for (const lang of LANGS) {
      if (value === null || typeof value !== 'object' || typeof value[lang] !== 'string' || value[lang].trim() === '') {
        problems.push(`${label} ${field}.${lang}: ausente ou vazio`);
      }
    }
  }
}

export function checkI18n(dir) {
  const problems = [];
  const signals = load(join(dir, 'signals.json'), problems);
  const lenses = load(join(dir, 'lenses.json'), problems);
  signals.forEach((s, i) => checkFields(`signals.json[${s && s.id ? s.id : '#' + i}]`, s || {}, SIGNAL_FIELDS, problems));
  lenses.forEach((l, i) => checkFields(`lenses.json[${l && l.id ? l.id : '#' + i}]`, l || {}, LENS_FIELDS, problems));
  return problems;
}

function main() {
  const args = process.argv.slice(2);
  const i = args.indexOf('--dir');
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = i >= 0 && args[i + 1] ? resolve(args[i + 1]) : resolve(here, '..', 'catalog');
  const problems = checkI18n(dir);
  if (problems.length) {
    for (const p of problems) console.error(p);
    console.error(`check-i18n: ${problems.length} campo(s) sem tradução`);
    process.exit(1);
  }
  console.log('check-i18n: ok (en e pt-BR em todos os campos)');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
