#!/usr/bin/env node
// Deterministic collection for a UX review: writes `_collect.md` into the run directory. Every measurement is
// evidence of confidence C3 (measured), and the lenses must NOT re-report what is already listed here.
//
//   node scripts/collect.mjs --out docs/ux-review/<run_id> --url https://app.example.test/ \
//        [--routes /list,/detail] [--actions steps.json] [--evidence-dir <dir outside any repo>] \
//        [--themes light,dark] [--storage-state file] [--viewport 1280x800] \
//        [--external name=path]... [--include-text] [--lang pt-BR|en] [--require-playwright]
//
// With Playwright (optional peer, see sim/playwright/README.md): axe-core when available, contrast in both
// themes, primary-action count, small targets, network timings of the main actions, screenshots per state.
// Without it the script degrades: it still writes `_collect.md` and lists exactly what was NOT collected.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { assertOutsideRepos, HarnessError, loadPlaywright, parseSteps, parseViewport, runReplay } from '../sim/playwright/harness.mjs';

// ---------- pure helpers (exported, unit-testable) ----------

/** WCAG relative luminance of an [r,g,b] (0-255) colour. */
export function luminance([r, g, b]) {
  const f = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

export function contrastRatio(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  const [hi, lo] = a >= b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

/** Alpha-composite [r,g,b,a] over an opaque [r,g,b]. */
export function blend([r, g, b, a], [br, bg, bb]) {
  return [Math.round(r * a + br * (1 - a)), Math.round(g * a + bg * (1 - a)), Math.round(b * a + bb * (1 - a))];
}

export function isLargeText(fontSizePx, fontWeight) {
  return fontSizePx >= 24 || (fontSizePx >= 18.66 && Number(fontWeight) >= 700);
}

export function requiredRatio(fontSizePx, fontWeight) {
  return isLargeText(fontSizePx, fontWeight) ? 3 : 4.5;
}

const STRINGS = {
  en: {
    title: 'Deterministic collection',
    note: 'Everything below was measured by script (confidence C3). Lenses do not re-report it; they may reference it.',
    notCollected: 'Not collected',
    nothingMissing: 'Nothing was skipped.',
    page: 'Page',
    contrast: 'Text contrast',
    contrastNote: 'Approximate: the background is resolved by walking ancestors; images and gradients are skipped.',
    checked: 'text elements checked',
    failing: 'below the WCAG AA ratio',
    axe: 'axe-core violations (WCAG 2.2 A/AA tags)',
    axeNone: 'No axe-core violations reported.',
    actions: 'Primary actions and targets',
    primary: 'primary-looking actions (heuristic: submit buttons, primary variant classes or data-variant)',
    interactive: 'visible interactive elements',
    small: 'visible targets smaller than 24x24 CSS px',
    load: 'Initial load',
    timings: 'Main actions: network timings',
    states: 'Screenshots per state',
    external: 'External tool output (verbatim, truncated)',
  },
  'pt-BR': {
    title: 'Coleta determinística',
    note: 'Tudo abaixo foi medido por script (confiança C3). As lentes não repetem; podem referenciar.',
    notCollected: 'Não coletado',
    nothingMissing: 'Nada foi pulado.',
    page: 'Página',
    contrast: 'Contraste de texto',
    contrastNote: 'Aproximado: o fundo é resolvido subindo pelos ancestrais; imagens e gradientes são ignorados.',
    checked: 'elementos de texto conferidos',
    failing: 'abaixo da razão WCAG AA',
    axe: 'Violações do axe-core (tags WCAG 2.2 A/AA)',
    axeNone: 'O axe-core não reportou violações.',
    actions: 'Ações primárias e alvos',
    primary: 'ações com cara de primária (heurística: botões de envio, classes de variante primária ou data-variant)',
    interactive: 'elementos interativos visíveis',
    small: 'alvos visíveis menores que 24x24 px CSS',
    load: 'Carga inicial',
    timings: 'Ações principais: tempos de rede',
    states: 'Capturas por estado',
    external: 'Saída de ferramenta externa (literal, truncada)',
  },
};

const slug = (s) => String(s).replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'root';

// ---------- in-page probes (serialized into the browser: no closures) ----------

function probePage(includeText) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const toRgba = (css) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0;
  };
  const describe = (el) => {
    let s = el.tagName.toLowerCase();
    if (el.id) s += `#${el.id}`;
    else if (el.classList.length) s += `.${el.classList[0]}`;
    const role = el.getAttribute('role');
    if (role) s += `[role=${role}]`;
    if (includeText) s += ` "${(el.textContent || '').trim().slice(0, 24)}"`;
    return s;
  };
  const resolveBg = (el) => {
    let chain = [];
    let node = el;
    let bgImage = false;
    while (node && node.nodeType === 1) {
      const cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') bgImage = true;
      const c = toRgba(cs.backgroundColor);
      if (c[3] > 0) chain.push(c);
      if (c[3] >= 1) break;
      node = node.parentElement;
    }
    return { chain, bgImage };
  };

  const text = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let n;
  while ((n = walker.nextNode())) {
    if (!n.nodeValue || !n.nodeValue.trim()) continue;
    const el = n.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const { chain, bgImage } = resolveBg(el);
    text.push({
      el: describe(el),
      fg: toRgba(cs.color),
      chain,
      bgImage,
      size: parseFloat(cs.fontSize),
      weight: cs.fontWeight,
    });
    if (text.length >= 1500) break;
  }

  const sel = 'button, [role=button], a[role=button], input[type=submit], input[type=button], a[href], input:not([type=hidden]), select, textarea, [role=tab], [role=menuitem], [role=checkbox], [role=switch]';
  const interactive = [...document.querySelectorAll(sel)].filter(visible);
  const buttonSel = 'button, [role=button], a[role=button], input[type=submit], input[type=button]';
  const primary = interactive.filter((el) => {
    if (!el.matches(buttonSel)) return false;
    const cls = typeof el.className === 'string' ? el.className : '';
    return el.getAttribute('type') === 'submit' || el.getAttribute('data-variant') === 'primary' || /\b(btn-primary|primary|cta)\b/i.test(cls);
  });
  const small = interactive
    .map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width < 24 || r.height < 24)
    .map(({ el, r }) => `${describe(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
  const nav = performance.getEntriesByType('navigation')[0];
  return {
    text,
    interactive: interactive.length,
    primary: primary.length,
    primaryList: primary.slice(0, 10).map(describe),
    small: small.slice(0, 15),
    smallCount: small.length,
    load: nav ? { domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd), loadMs: Math.round(nav.loadEventEnd), ttfbMs: Math.round(nav.responseStart) } : null,
  };
}

/** Node side of the contrast computation. */
export function evaluateContrast(textProbe) {
  const failing = [];
  let checked = 0;
  let skipped = 0;
  const dedup = new Set();
  for (const t of textProbe) {
    if (t.bgImage) {
      skipped++;
      continue;
    }
    let bg = [255, 255, 255];
    let assumed = true;
    for (let i = t.chain.length - 1; i >= 0; i--) {
      bg = blend(t.chain[i], bg);
      if (t.chain[i][3] >= 1) assumed = false;
    }
    const fg = t.fg[3] < 1 ? blend(t.fg, bg) : t.fg.slice(0, 3);
    const ratio = contrastRatio(fg, bg);
    checked++;
    const need = requiredRatio(t.size, t.weight);
    if (ratio < need) {
      const key = `${t.el}|${fg}|${bg}`;
      if (dedup.has(key)) continue;
      dedup.add(key);
      failing.push({ el: t.el, ratio: Math.round(ratio * 100) / 100, need, fg: `rgb(${fg.join(',')})`, bg: `rgb(${bg.join(',')})`, bgAssumed: assumed });
    }
  }
  failing.sort((a, b) => a.ratio - b.ratio);
  return { checked, skipped, failing };
}

// ---------- axe ----------

function findAxeSource(env = process.env) {
  const candidates = [];
  if (env.RICHER_UX_AXE) candidates.push(path.resolve(env.RICHER_UX_AXE));
  try {
    candidates.push(createRequire(path.join(process.cwd(), 'noop.js')).resolve('axe-core/axe.min.js'));
  } catch {
    // not installed in the target project
  }
  const hit = candidates.find((p) => existsSync(p));
  return hit ? readFileSync(hit, 'utf8') : null;
}

// ---------- main ----------

function parse(argv) {
  const o = { routes: [], external: [], themes: ['light', 'dark'] };
  const withValue = new Set(['--out', '--url', '--routes', '--actions', '--evidence-dir', '--themes', '--storage-state', '--viewport', '--external', '--lang', '--timeout']);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (['--include-text', '--require-playwright', '--help'].includes(a)) o[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = true;
    else if (withValue.has(a)) {
      const v = argv[++i];
      if (v === undefined) throw new HarnessError(`${a} needs a value`);
      if (a === '--routes') o.routes = v.split(',').map((x) => x.trim()).filter(Boolean);
      else if (a === '--themes') o.themes = v.split(',').map((x) => x.trim()).filter(Boolean);
      else if (a === '--external') o.external.push(v);
      else o[a.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = v;
    } else throw new HarnessError(`unknown argument ${a}`);
  }
  return o;
}

export async function collect(o) {
  const lang = o.lang === 'en' ? 'en' : 'pt-BR';
  const S = STRINGS[lang];
  if (!o.out) throw new HarnessError('--out <run directory> is required');
  mkdirSync(o.out, { recursive: true });
  const notCollected = [];
  const sections = [];
  let playwright = null;
  let axeSource = null;
  let axeOn = false;
  const evidence = path.resolve(o.evidenceDir || path.join(os.tmpdir(), 'richer-ux', path.basename(path.resolve(o.out))));
  assertOutsideRepos(evidence);

  if (!o.url) {
    notCollected.push('everything browser-based: no --url was given');
  } else {
    try {
      playwright = await loadPlaywright();
    } catch (e) {
      if (o.requirePlaywright) throw e;
      notCollected.push(`everything browser-based (axe, contrast, primary-action count, small targets, action timings, screenshots): ${e.message.split('. ')[0]}`);
    }
  }

  if (playwright) {
    axeSource = findAxeSource();
    if (!axeSource) notCollected.push('axe-core: not found (set RICHER_UX_AXE to axe.min.js or install axe-core in the target project)');
    const routes = o.routes.length ? o.routes : [''];
    const viewport = o.viewport ? parseViewport(o.viewport) : { width: 1280, height: 800 };
    const browser = await playwright.chromium.launch({ headless: true });
    try {
      for (const route of routes) {
        const target = route ? new URL(route, o.url).toString() : o.url;
        const lines = [`## ${S.page}: ${route || '/'}`, ''];
        for (const theme of o.themes) {
          const ctx = await browser.newContext({ viewport, colorScheme: theme, ...(o.storageState ? { storageState: o.storageState } : {}), serviceWorkers: 'block' });
          const page = await ctx.newPage();
          // collection is read-only too: same rule as the simulation harness
          await ctx.route('**/*', (r) => (['GET', 'HEAD', 'OPTIONS'].includes(r.request().method()) ? r.continue() : r.abort('blockedbyclient')));
          try {
            await page.goto(target, { waitUntil: 'load', timeout: Number(o.timeout || 30000) });
            await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
            const shotDir = path.join(evidence, 'screens');
            mkdirSync(shotDir, { recursive: true });
            const shot = path.join(shotDir, `${slug(route || 'root')}-${theme}-initial.png`);
            await page.screenshot({ path: shot });
            const probe = await page.evaluate(probePage, Boolean(o.includeText));
            const contrast = evaluateContrast(probe.text);
            lines.push(`### ${S.contrast} (${theme})`, '', `_${S.contrastNote}_`, '', `- ${contrast.checked} ${S.checked}; ${contrast.failing.length} ${S.failing}; ${contrast.skipped} skipped (image/gradient background)`);
            for (const f of contrast.failing.slice(0, 30)) lines.push(`  - \`${f.el}\` ${f.ratio}:1 (needs ${f.need}:1) fg ${f.fg} on ${f.bg}${f.bgAssumed ? ' (page background assumed white)' : ''}`);
            lines.push('');
            if (theme === o.themes[0]) {
              lines.push(`### ${S.actions}`, '', `- ${probe.primary} ${S.primary}${probe.primaryList.length ? ': ' + probe.primaryList.map((x) => `\`${x}\``).join(', ') : ''}`, `- ${probe.interactive} ${S.interactive}`, `- ${probe.smallCount} ${S.small}${probe.small.length ? ': ' + probe.small.map((x) => `\`${x}\``).join(', ') : ''}`, '');
              if (probe.load) lines.push(`### ${S.load}`, '', `- time to first byte ${probe.load.ttfbMs} ms, DOMContentLoaded ${probe.load.domContentLoadedMs} ms, load ${probe.load.loadMs} ms`, '');
            }
            if (axeSource) {
              await page.addScriptTag({ content: axeSource });
              const res = await page.evaluate(() => globalThis.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }));
              axeOn = true;
              lines.push(`### ${S.axe} (${theme})`, '');
              if (!res.violations.length) lines.push(S.axeNone);
              for (const v of res.violations) lines.push(`- \`${v.id}\` (${v.impact}) ${v.nodes.length} node(s): ${v.nodes.slice(0, 3).map((n) => `\`${n.target.join(' ')}\``).join(', ')} ${v.helpUrl}`);
              lines.push('');
            }
            lines.push(`${S.states}: \`${shot}\``, '');
          } catch (e) {
            notCollected.push(`${route || '/'} (${theme}): ${String(e.message).split('\n')[0]}`);
          } finally {
            await ctx.close();
          }
        }
        sections.push(lines.join('\n'));
      }
    } finally {
      await browser.close();
    }

    if (o.actions) {
      try {
        const steps = parseSteps(readFileSync(o.actions, 'utf8'));
        const trace = await runReplay(
          { url: o.url, steps, out: path.join(evidence, 'actions'), maxSteps: Math.max(steps.length, 1), allowReadPost: [], allowGoto: false, storageState: o.storageState, viewport, colorScheme: 'light', timeoutMs: 8000, maxWaitMs: 90000, fullPage: false, headed: false, continueOnError: true },
          playwright,
        );
        const rows = trace.steps.map((s) => `| ${s.index} | ${s.action} | ${[s.target, s.value].filter(Boolean).join(' / ').replace(/\|/g, '/')} | ${s.result} | ${s.elapsedMs} | ${s.requests} | ${s.slowestMs} | ${s.blockedWrites.length} | \`${s.screenshot || ''}\` |`);
        sections.push([`## ${S.timings}`, '', '| # | action | target / value | result | ms | requests | slowest request ms | blocked writes | screenshot |', '|---|---|---|---|---|---|---|---|---|', ...rows, ''].join('\n'));
      } catch (e) {
        notCollected.push(`action timings: ${String(e.message).split('\n')[0]}`);
      }
    } else {
      notCollected.push('action timings: no --actions steps file was given');
    }
  }

  const ext = [];
  for (const spec of o.external) {
    const [name, ...rest] = spec.split('=');
    const file = rest.join('=');
    if (!name || !file || !existsSync(file)) {
      notCollected.push(`external ${name || spec}: file not found`);
      continue;
    }
    const body = readFileSync(file, 'utf8');
    ext.push(`## ${S.external}: ${name}`, '', '```', body.length > 12000 ? `${body.slice(0, 12000)}\n... (truncated)` : body, '```', '');
  }

  const fm = [
    '---',
    'type: ux-collect',
    `generated_at: ${new Date().toISOString()}`,
    `url: ${o.url || ''}`,
    `lang: ${lang}`,
    `playwright: ${Boolean(playwright)}`,
    `axe: ${axeOn}`,
    `themes: [${o.themes.join(', ')}]`,
    `evidence_dir: ${evidence}`,
    `not_collected_count: ${notCollected.length}`,
    '---',
    '',
    `# ${S.title}`,
    '',
    S.note,
    '',
    `## ${S.notCollected}`,
    '',
    ...(notCollected.length ? notCollected.map((x) => `- ${x}`) : [S.nothingMissing]),
    '',
  ];
  const file = path.join(o.out, '_collect.md');
  writeFileSync(file, [...fm, ...sections, ...ext].join('\n') + '\n', 'utf8');
  return { file, playwright: Boolean(playwright), axe: axeOn, notCollected, evidence };
}

export async function main(argv = process.argv.slice(2)) {
  try {
    const o = parse(argv);
    if (o.help || argv.length === 0) {
      console.log('usage: node scripts/collect.mjs --out <run dir> [--url <u>] [--routes /a,/b] [--actions steps.json] [--evidence-dir <dir outside any repo>] [--themes light,dark] [--external name=path] [--lang pt-BR|en]');
      return 0;
    }
    const r = await collect(o);
    console.log(JSON.stringify({ ok: true, file: r.file, playwright: r.playwright, axe: r.axe, not_collected: r.notCollected }, null, 2));
    return 0;
  } catch (e) {
    console.error(`collect: ${e.message}`);
    return e instanceof HarnessError ? e.code : 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().then((c) => process.exit(c));
}
