#!/usr/bin/env node
/*
 * Optional codemod for hoist-react v92 that moves grid columns to text renderers, which render and
 * autosize faster. See "Text Renderers" in the grid README.
 *
 *   renderer: numberRenderer({colorSpec: true})  →  textRenderer: numberTextRenderer({colorSpec: true})
 *
 * It swaps a number or date renderer factory call only when a text renderer supports its options,
 * and updates the `@xh/hoist/format` import. It reports every other call, with the reason.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v92/codemod-text-renderers.mjs [--dry]
 *       [--exclude <path>] [path ...]
 *
 * Paths default to `./client-app/src` if present, else the current directory. `--dry` reports
 * without writing. `--exclude` skips a file or folder - repeat it for more. Run `tsc` and the app's
 * formatter afterwards.
 */
import {existsSync, promises as fs} from 'node:fs';
import path from 'node:path';

const EXCLUDED_DIRS = new Set(['node_modules', 'build', 'dist', '.git', '.idea', '.husky']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx']);

const NUMBER_FACTORIES = ['number', 'thousands', 'millions', 'billions', 'quantity', 'price', 'percent'];
const DATE_FACTORIES = ['date', 'dateTime', 'dateTimeSec', 'time', 'compactDate'];
const MARKUP_KEYS = ['withSignGlyph', 'labelCls', 'tooltip', 'asHtml'];
const LITERAL_KEYS = ['label', 'nullDisplay', 'zeroDisplay'];

const RENDERER_RE = new RegExp(
    `(?<![\\w$.])renderer(\\s*:\\s*)(${[...NUMBER_FACTORIES, ...DATE_FACTORIES].join('|')})Renderer\\s*\\(`,
    'g'
);
const FORMAT_IMPORT_RE = /import\s*\{([^}]*)\}\s*from\s*(['"])(@xh\/hoist\/format(?:\/[\w/]*)?)\2;?/g;
const LITERAL_RE = /^(?:(['"`])[^'"`]*\1|-?[\d.]+|true|false|null)$/;

//------------------------------------------------------------------
// Argument parsing and file walking
//------------------------------------------------------------------
const args = process.argv.slice(2);
const dry = args.includes('--dry');
const excludes = [];
const roots = [];
for (let i = 0; i < args.length; i++) {
    if (args[i] === '--dry') continue;
    if (args[i] === '--exclude') excludes.push(path.resolve(args[++i]));
    else roots.push(args[i]);
}
if (!roots.length) roots.push(existsSync('client-app/src') ? 'client-app/src' : '.');

async function* walk(p) {
    const abs = path.resolve(p);
    if (excludes.some(e => abs === e || abs.startsWith(e + path.sep))) return;
    const stat = await fs.stat(abs);
    if (stat.isFile()) {
        if (CODE_EXTS.has(path.extname(abs))) yield abs;
        return;
    }
    for (const ent of await fs.readdir(abs, {withFileTypes: true})) {
        if (ent.isDirectory() && EXCLUDED_DIRS.has(ent.name)) continue;
        yield* walk(path.join(abs, ent.name));
    }
}

//------------------------------------------------------------------
// Rewriting
//------------------------------------------------------------------
const report = [];
const note = (file, line, msg) =>
    report.push(`${path.relative(process.cwd(), file)}:${line}  ${msg}`);

async function processFile(file) {
    const text = await fs.readFile(file, 'utf8'),
        lines = text.split('\n'),
        lineOf = idx => text.slice(0, idx).split('\n').length,
        swapped = new Set();

    let out = '',
        last = 0,
        count = 0;
    for (const m of text.matchAll(RENDERER_RE)) {
        const line = lineOf(m.index),
            lineText = lines[line - 1].trim();
        if (/^(\/\/|\*)/.test(lineText)) continue;

        const [, sep, base] = m,
            open = m.index + m[0].length,
            {end} = scanGroup(text, open),
            reason = end < 0 ? 'options could not be read' : checkOptions(text.slice(open, end), base);
        if (reason) {
            note(file, line, `${reason} - keep the renderer, or swap by hand\n      ${lineText}`);
            continue;
        }
        out += text.slice(last, m.index) + `textRenderer${sep}${base}TextRenderer(`;
        last = open;
        swapped.add(base);
        count++;
    }
    if (!count) return 0;

    out = updateImports(out + text.slice(last), swapped, file);
    if (!dry) await fs.writeFile(file, out);
    return count;
}

// Scan from just inside an opening bracket to the bracket that closes it. Returns its index, or -1,
// and the parts between the top-level commas.
function scanGroup(text, start) {
    const parts = [];
    let depth = 0,
        from = start;
    for (let i = start; i < text.length; i++) {
        const c = text[i];
        if (`'"\``.includes(c)) {
            i = text.indexOf(c, i + 1);
            if (i < 0) break;
        } else if ('([{'.includes(c)) {
            depth++;
        } else if (')]}'.includes(c) && depth-- === 0) {
            parts.push(text.slice(from, i).trim());
            return {end: i, parts: parts.filter(Boolean)};
        } else if (c === ',' && depth === 0) {
            parts.push(text.slice(from, i).trim());
            from = i + 1;
        }
    }
    return {end: -1, parts: []};
}

// Why a call's options are not safe for a text renderer, or null if they are.
function checkOptions(src, base) {
    src = src.trim();
    if (!src) return null;
    if (DATE_FACTORIES.includes(base) && /^(['"`])[^'"`]*\1$/.test(src)) return null;
    if (!src.startsWith('{') || !src.endsWith('}')) return 'options are not an object literal';

    for (const entry of scanGroup(src, 1).parts) {
        if (entry.startsWith('...')) return 'options include a spread';
        const colon = entry.indexOf(':'),
            key = (colon < 0 ? entry : entry.slice(0, colon)).trim().replace(/^['"]|['"]$/g, ''),
            value = colon < 0 ? '' : entry.slice(colon + 1).trim();
        if (MARKUP_KEYS.includes(key)) return `\`${key}\` needs markup`;
        if (key === 'colorSpec' && !/^(true|false)$/.test(value)) {
            return '`colorSpec` may hold inline styles';
        }
        if (LITERAL_KEYS.includes(key) && !LITERAL_RE.test(value)) {
            return `\`${key}\` may be an element`;
        }
    }
    return null;
}

// Import each text factory beside its renderer factory, and drop renderer factories no longer used.
// Rewritten imports are on one line, for the app's formatter to wrap.
function updateImports(text, swapped, file) {
    const body = text.replace(FORMAT_IMPORT_RE, ''),
        uses = name => new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(body),
        baseOf = name => name.match(/^(\w+)Renderer$/)?.[1],
        found = new Set();

    const ret = text.replace(FORMAT_IMPORT_RE, (stmt, list, quote, module) => {
        const names = list.split(',').map(n => n.trim()).filter(Boolean);
        if (!names.some(n => swapped.has(baseOf(n)))) return stmt;

        const out = names.flatMap(n => {
            const base = baseOf(n);
            if (!swapped.has(base)) return [n];
            found.add(base);
            return uses(n) ? [n, `${base}TextRenderer`] : [`${base}TextRenderer`];
        });
        return `import {${[...new Set(out)].join(', ')}} from ${quote}${module}${quote};`;
    });

    for (const base of swapped) {
        if (!found.has(base)) note(file, 1, `import ${base}TextRenderer from '@xh/hoist/format' by hand`);
    }
    return ret;
}

//------------------------------------------------------------------
// Main
//------------------------------------------------------------------
let files = 0,
    calls = 0;
for (const root of roots) {
    for await (const file of walk(root)) {
        const n = await processFile(file);
        if (n) {
            files++;
            calls += n;
        }
    }
}
console.log(`${dry ? 'Would swap' : 'Swapped'} ${calls} renderer(s) in ${files} file(s).`);
if (report.length) {
    console.log(`\n${report.length} renderer(s) to review by hand:\n`);
    console.log(report.join('\n'));
}
