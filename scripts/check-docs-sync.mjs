#!/usr/bin/env node
// Checks that every pt-BR source document has an English translation whose
// first line records the source hash: <!-- source: <sha256, 12 hex chars> -->
// Stale translation: WARNING, exit 0. Missing pair or missing marker: exit 1.
// `--write` refreshes the markers (maintainer use). `--root <dir>` overrides the repo root.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MARKER = /^<!-- source: ([0-9a-f]{12}) -->\r?\n?/;

export function hash12(text) {
  return createHash('sha256').update(text.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
}

function listMd(dir, suffix = '.md') {
  return existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(suffix)).sort() : [];
}

/** Returns [{ source, target }] relative to root, with posix separators. */
export function listPairs(root) {
  const pairs = [];
  for (const f of listMd(join(root, 'docs', 'pt-BR'))) {
    pairs.push({ source: `docs/pt-BR/${f}`, target: `docs/en/${f}` });
  }
  if (existsSync(join(root, 'README.pt-BR.md'))) {
    pairs.push({ source: 'README.pt-BR.md', target: 'README.md' });
  }
  for (const f of listMd(join(root, 'examples'), '.pt-BR.md')) {
    pairs.push({ source: `examples/${f}`, target: `examples/${f.replace(/\.pt-BR\.md$/, '.en.md')}` });
  }
  if (existsSync(join(root, 'evals', 'README.pt-BR.md'))) {
    pairs.push({ source: 'evals/README.pt-BR.md', target: 'evals/README.md' });
  }
  return pairs;
}

export function checkPairs(root, { write = false } = {}) {
  const errors = [];
  const warnings = [];
  const written = [];
  const pairs = listPairs(root);
  if (pairs.length === 0) errors.push('no pt-BR source documents found');
  for (const { source, target } of pairs) {
    const want = hash12(readFileSync(join(root, source), 'utf8'));
    const targetPath = join(root, target);
    if (!existsSync(targetPath)) {
      errors.push(`${target}: translation missing (source ${source})`);
      continue;
    }
    const text = readFileSync(targetPath, 'utf8');
    const m = MARKER.exec(text);
    if (write) {
      if (m && m[1] === want) continue;
      const body = m ? text.slice(m[0].length) : text;
      writeFileSync(targetPath, `<!-- source: ${want} -->\n${body}`);
      written.push(target);
      continue;
    }
    if (!m) errors.push(`${target}: first line has no <!-- source: <hash> --> marker`);
    else if (m[1] !== want) warnings.push(`${target}: stale translation (marker ${m[1]}, source ${source} is ${want})`);
  }
  return { errors, warnings, written, pairs: pairs.length };
}

function main() {
  const args = process.argv.slice(2);
  const rootIdx = args.indexOf('--root');
  const root = rootIdx >= 0
    ? resolve(args[rootIdx + 1])
    : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const write = args.includes('--write');
  const { errors, warnings, written, pairs } = checkPairs(root, { write });
  for (const w of warnings) console.log(`AVISO/WARNING ${w}`);
  for (const e of errors) console.error(`ERRO/ERROR ${e}`);
  for (const w of written) console.log(`updated ${w}`);
  if (errors.length) process.exit(1);
  console.log(`docs-sync: ${pairs} pair(s) checked, ${warnings.length} stale warning(s)`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
