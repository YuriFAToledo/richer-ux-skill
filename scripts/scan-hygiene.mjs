#!/usr/bin/env node
// Scans tracked files (git ls-files, plus untracked not-ignored files) for forbidden patterns.
// scripts/hygiene-terms.json holds only GENERIC patterns (CNPJ, e-mail, tokens, user paths). A
// private list of project-specific names (same format, kept outside the repo) is merged in with
// `--terms <file>` or the RICHER_UX_HYGIENE_TERMS env var (a path); without it only the generic
// patterns run and a line says so. Falls back to a recursive walk outside git.
// Prints file:line:term and exits 1 on any hit. `--root <dir>` overrides the repo root.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const BINARY_EXT = /\.(png|jpe?g|gif|webp|ico|pdf|zip|gz|woff2?|ttf|eot)$/i;

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function mergeConfigs(...configs) {
  return {
    terms: configs.flatMap((c) => c.terms ?? []),
    patterns: configs.flatMap((c) => c.patterns ?? []),
    excludeFiles: configs.flatMap((c) => c.excludeFiles ?? []),
  };
}

export function compileTerms(config) {
  const rules = (config.terms ?? []).map((t) => {
    const body = t.regex ? t.term : escapeRe(t.term);
    const src = t.word ? `(?<![\\p{L}\\p{N}_])${body}(?![\\p{L}\\p{N}_])` : body;
    return { name: t.name ?? t.term, re: new RegExp(src, t.ci ? 'iu' : 'u') };
  });
  for (const p of config.patterns ?? []) {
    rules.push({
      name: p.name,
      re: new RegExp(p.regex, p.flags ?? 'g'),
      allow: p.allow ? new RegExp(p.allow, 'i') : null,
      global: true,
    });
  }
  return rules;
}

function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(root, full, out);
    else out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

export function listFiles(root) {
  try {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const files = out.split('\n').filter(Boolean);
    if (files.length) return files.filter((f) => existsSync(join(root, f)));
  } catch {
    // not a git repository: fall through
  }
  return walk(root);
}

export function scan(root, config) {
  const rules = compileTerms(config);
  const skip = new Set(config.excludeFiles ?? []);
  const findings = [];
  for (const file of listFiles(root)) {
    if (skip.has(file) || BINARY_EXT.test(file)) continue;
    let text;
    try {
      text = readFileSync(join(root, file), 'utf8');
    } catch {
      continue;
    }
    if (text.includes('\u0000')) continue;
    text.split(/\r?\n/).forEach((line, i) => {
      for (const rule of rules) {
        if (rule.global) {
          for (const m of line.matchAll(new RegExp(rule.re.source, 'g'))) {
            if (rule.allow && rule.allow.test(m[0])) continue;
            findings.push({ file, line: i + 1, term: rule.name });
          }
        } else if (rule.re.test(line)) {
          findings.push({ file, line: i + 1, term: rule.name });
        }
      }
    });
  }
  return findings;
}

function main() {
  const args = process.argv.slice(2);
  const idx = args.indexOf('--root');
  const root = idx >= 0 ? resolve(args[idx + 1]) : resolve(HERE, '..');
  const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
  const ti = args.indexOf('--terms');
  const privatePath = ti >= 0 ? resolve(args[ti + 1]) : process.env.RICHER_UX_HYGIENE_TERMS;
  let config = readJson(join(HERE, 'hygiene-terms.json'));
  if (privatePath) {
    config = mergeConfigs(config, readJson(privatePath));
    console.log(`hygiene: generic patterns + private list (${privatePath})`);
  } else {
    console.log('hygiene: only generic patterns ran; pass --terms <file> or set RICHER_UX_HYGIENE_TERMS to add a private name list');
  }
  const findings = scan(root, config);
  for (const f of findings) console.error(`${f.file}:${f.line}:${f.term}`);
  if (findings.length) {
    console.error(`hygiene: ${findings.length} forbidden occurrence(s)`);
    process.exit(1);
  }
  console.log('hygiene: clean');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
