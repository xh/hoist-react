#!/usr/bin/env node
/*
 * Optional codemod that moves grid columns from markup renderers to text renderers.
 *
 * A text renderer returns plain text, which ag-Grid writes into a plain cell. It renders and
 * autosizes much faster than a renderer, which makes each cell a React component. For the number
 * and date renderer factories in `@xh/hoist/format`, the swap is a rename:
 *
 *   renderer: numberRenderer({colorSpec: true})  →  textRenderer: numberTextRenderer({colorSpec: true})
 *   renderer: dateRenderer('MMM D')              →  textRenderer: dateTextRenderer('MMM D')
 *
 * It rewrites a call only when its options are safe for a text renderer: no options, a date
 * format string, or an object literal that a text renderer supports. It then adds the text
 * factories to the file's `@xh/hoist/format` import and drops the factories no longer used.
 *
 * Everything else is reported, not rewritten, with the file and line:
 *   - options that need markup: `withSignGlyph`, `labelCls`, `tooltip`, `asHtml`;
 *   - a `colorSpec` other than `true` or `false`, which may hold inline styles;
 *   - a `label`, `nullDisplay` or `zeroDisplay` that is not a literal, as it may be an element;
 *   - options passed as a variable or spread, which the codemod cannot read.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v92/codemod-text-renderers.mjs [--dry]
 *       [--exclude <path>] [path ...]
 *
 * Paths default to `./client-app/src` if present, else the current directory - pass `src` when
 * running from `client-app`. Files are walked recursively, rewriting .ts/.tsx/.js/.jsx. Skips
 * node_modules, build/, dist/ and .git/. `--dry` reports without writing. `--exclude` skips a file
 * or folder - repeat it for more.
 *
 * The codemod matches any `renderer:` key, not just those of grid columns. Run `tsc` afterwards:
 * it flags a `textRenderer` on an object that has none, and a column that now sets it twice. Then
 * run the app's formatter over the changed files, and check the grids. See "Text Renderers" in the
 * grid README for the few ways a text renderer cell differs.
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

async function processFile(file) {
    const text = await fs.readFile(file, 'utf8'),
        lineOf = idx => text.slice(0, idx).split('\n').length,
        lineText = idx => text.split('\n')[lineOf(idx) - 1].trim(),
        swapped = new Set();

    let out = '',
        last = 0,
        count = 0;
    for (const m of text.matchAll(RENDERER_RE)) {
        if (/^\s*(\/\/|\*)/.test(lineText(m.index))) continue;
        const [, sep, base] = m,
            open = m.index + m[0].length,
            close = findClose(text, open),
            reason = close < 0 ? 'options could not be read' : checkOptions(text.slice(open, close), base);
        if (reason) {
            const rel = path.relative(process.cwd(), file);
            report.push(`${rel}:${lineOf(m.index)}  ${reason} - keep the renderer, or swap by hand\n      ${lineText(m.index)}`);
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

// Index of the `)` that closes the call opened just before `start`, or -1.
function findClose(text, start) {
    let depth = 0;
    for (let i = start; i < text.length; i++) {
        const c = text[i];
        if (c === "'" || c === '"' || c === '`') {
            i = text.indexOf(c, i + 1);
            if (i < 0) return -1;
        } else if ('([{'.includes(c)) {
            depth++;
        } else if (')]}'.includes(c)) {
            if (depth === 0) return c === ')' ? i : -1;
            depth--;
        }
    }
    return -1;
}

// Why a call's options are not safe for a text renderer, or null if they are.
function checkOptions(src, base) {
    src = src.trim();
    if (!src) return null;
    if (DATE_FACTORIES.includes(base) && /^(['"`])[^'"`]*\1$/.test(src)) return null;
    if (!src.startsWith('{') || !src.endsWith('}')) return 'options are not an object literal';

    for (const entry of splitTopLevel(src.slice(1, -1))) {
        if (entry.startsWith('...')) return 'options include a spread';
        const colon = entry.indexOf(':'),
            key = (colon < 0 ? entry : entry.slice(0, colon)).trim().replace(/^['"]|['"]$/g, ''),
            value = colon < 0 ? null : entry.slice(colon + 1).trim();
        if (MARKUP_KEYS.includes(key)) return `\`${key}\` needs markup`;
        if (key === 'colorSpec' && !/^(true|false)$/.test(value)) {
            return '`colorSpec` may hold inline styles';
        }
        if (LITERAL_KEYS.includes(key) && !LITERAL_RE.test(value ?? '')) {
            return `\`${key}\` may be an element`;
        }
    }
    return null;
}

// Split an object literal's body on its top-level commas.
function splitTopLevel(body) {
    const ret = [];
    let depth = 0,
        start = 0;
    for (let i = 0; i < body.length; i++) {
        const c = body[i];
        if (c === "'" || c === '"' || c === '`') i = body.indexOf(c, i + 1);
        else if ('([{'.includes(c)) depth++;
        else if (')]}'.includes(c)) depth--;
        else if (c === ',' && depth === 0) {
            ret.push(body.slice(start, i).trim());
            start = i + 1;
        }
    }
    ret.push(body.slice(start).trim());
    return ret.filter(Boolean);
}

// Import the text factories, and drop the renderer factories the file no longer uses.
function updateImports(text, swapped, file) {
    const imports = [...text.matchAll(FORMAT_IMPORT_RE)],
        body = text.replace(FORMAT_IMPORT_RE, ''),
        uses = name => new RegExp(`(?<![\\w$.])${name}(?![\\w$])`).test(body),
        target = imports.find(m => m[3] === '@xh/hoist/format') ?? imports[0],
        added = [...swapped].map(base => `${base}TextRenderer`);

    if (!target) {
        const rel = path.relative(process.cwd(), file);
        report.push(`${rel}:1  no import from '@xh/hoist/format' - import ${added.join(', ')} by hand`);
        return text;
    }

    let ret = text;
    for (const m of imports.reverse()) {
        const names = m[1].split(',').map(s => s.trim()).filter(Boolean),
            kept = names.filter(n => !swapped.has(n.replace(/Renderer$/, '')) || uses(n));
        if (m === target) kept.push(...added.filter(n => !names.includes(n)));

        const wasSorted = names.every((n, i) => !i || names[i - 1].localeCompare(n) <= 0);
        if (wasSorted) kept.sort((a, b) => a.localeCompare(b));

        let end = m.index + m[0].length,
            replacement = '';
        if (kept.length) {
            const list = m[1].includes('\n') ? `\n    ${kept.join(',\n    ')}\n` : kept.join(', ');
            replacement = `import {${list}} from ${m[2]}${m[3]}${m[2]};`;
        } else if (ret[end] === '\n') {
            end++;
        }
        ret = ret.slice(0, m.index) + replacement + ret.slice(end);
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
