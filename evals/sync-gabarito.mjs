#!/usr/bin/env node
// sync-gabarito.mjs: derives, from catalog/signals.json, the owner lens of every expected item of evals/gabarito.json
// and adds to `aceita` the generic L1 heuristic id (UX-NH-*) that stands for the same defect, so lens L1 is not
// punished for reporting the generic id. Only ever ADDS ids to `aceita`; never removes a hand-written one.
//
//   node evals/sync-gabarito.mjs           # rewrites evals/gabarito.json when something changed
//   node evals/sync-gabarito.mjs --check   # exit 1 when the gabarito is out of sync (used by the tests)
//
// The generic <-> specific link is read from the catalog itself: the check text of each UX-NH-* signal names the
// specialist signals it stands for ("Specific cases: ...", "specialist signal (...)"). Wildcards (UX-EST-*) and
// ranges (UX-HIER-1..3) are expanded.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');

/** Map specificId -> [UX-NH-n ...], from the sentences of each UX-NH-* check that list specialist signals. */
export function derivarNh(catalogo) {
  const ids = catalogo.map((s) => s.id);
  const mapa = new Map();
  for (const nh of catalogo.filter((s) => /^UX-NH-\d+$/.test(s.id))) {
    const texto = nh.check?.en || '';
    const i = texto.search(/Specific cases?|specialist signal|report those IDs/i);
    if (i < 0) continue;
    const frase = texto.slice(i).split(/\.\s|\.$/)[0];
    const achados = new Set();
    for (const m of frase.matchAll(/UX-([A-Z0-9]+)-(\*|\d+)(?:\.\.(\d+))?/g)) {
      const [, pref, a, b] = m;
      if (a === '*') ids.filter((x) => x.startsWith(`UX-${pref}-`)).forEach((x) => achados.add(x));
      else if (b) for (let n = Number(a); n <= Number(b); n++) achados.add(`UX-${pref}-${n}`);
      else achados.add(`UX-${pref}-${a}`);
    }
    for (const alvo of achados) {
      if (!mapa.has(alvo)) mapa.set(alvo, []);
      mapa.get(alvo).push(nh.id);
    }
  }
  return mapa;
}

/** Fills `lens` and extends `aceita`. Returns { gabarito, mudancas, ausentes }. */
export function sincronizar(gabarito, catalogo) {
  const porId = new Map(catalogo.map((s) => [s.id, s]));
  const nh = derivarNh(catalogo);
  const g = structuredClone(gabarito);
  const mudancas = [], ausentes = [];
  for (const c of g.casos) {
    for (const e of c.esperados) {
      const s = porId.get(e.regra);
      if (!s) { ausentes.push(`${c.id}:${e.regra}`); continue; }
      if (e.lens !== s.lens) { mudancas.push(`${c.id} ${e.regra} lens ${e.lens} -> ${s.lens}`); e.lens = s.lens; }
      const atuais = new Set(e.aceita || []);
      for (const id of nh.get(e.regra) || []) {
        if (atuais.has(id) || id === e.regra) continue;
        e.aceita = [...(e.aceita || []), id];
        atuais.add(id);
        mudancas.push(`${c.id} ${e.regra} aceita +${id}`);
      }
      if (e.aceita && !e.aceita.length) delete e.aceita;
    }
  }
  return { gabarito: g, mudancas, ausentes };
}

if (process.argv[1] && /sync-gabarito\.mjs$/.test(process.argv[1].replace(/\\/g, '/'))) {
  const gPath = path.join(AQUI, 'gabarito.json');
  const catalogo = JSON.parse(fs.readFileSync(path.join(RAIZ, 'catalog', 'signals.json'), 'utf8'));
  const { gabarito, mudancas, ausentes } = sincronizar(JSON.parse(fs.readFileSync(gPath, 'utf8')), catalogo);
  if (ausentes.length) console.error(`ids ausentes do catalogo: ${ausentes.join(', ')}`);
  if (process.argv.includes('--check')) {
    console.log(mudancas.length || ausentes.length ? `fora de sincronia (${mudancas.length} mudancas, ${ausentes.length} ausentes)` : 'em sincronia');
    process.exit(mudancas.length || ausentes.length ? 1 : 0);
  }
  if (mudancas.length) fs.writeFileSync(gPath, JSON.stringify(gabarito, null, 2) + '\n');
  console.log(mudancas.length ? mudancas.join('\n') : 'sem mudancas');
}
