#!/usr/bin/env node
/*
 * One-shot codemod for the hoist-react v93 color tint rename.
 *
 * The translucent tints of each color are now named for what they are:
 *
 *   `--xh-intent-{intent}-trans1`  →  `--xh-intent-{intent}-tint`
 *   `--xh-intent-{intent}-trans2`  →  `--xh-intent-{intent}-tint-strong`
 *   `--xh-intent-a1`               →  `--xh-tint-alpha`
 *   `--xh-intent-a2`               →  `--xh-tint-strong-alpha`
 *
 * Any `--xh-*-trans1` or `-trans2` name is renamed, including one with an interpolated intent,
 * such as `--xh-intent-#{$intent}-trans1` in SCSS or `--xh-intent-${intent}-trans1` in a template
 * literal. A Markdown line that names an old variable is reported, not rewritten, so a changelog
 * keeps the names it was written with.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v93/codemod-color-tints.mjs [--dry]
 *       [--exclude <path>] [path ...]
 *
 * Paths default to `./client-app/src` if present, else the current directory - pass `src` when
 * running from `client-app`. Files are walked recursively, rewriting .scss/.sass/.css/.less/.ts/
 * .tsx/.js/.jsx/.mjs and reporting on .md. Skips node_modules, build/, dist/ and .git/. `--dry`
 * reports without writing. `--exclude` skips a file or folder - repeat it for more.
 *
 * Review the diff afterwards, then load the app in both light and dark themes.
 */
import {promises as fs, existsSync} from 'node:fs';
import path from 'node:path';

const EXCLUDED_DIRS = new Set(['node_modules', 'build', 'dist', '.git', '.idea', '.husky']);
const CODE_EXTS = new Set(['.scss', '.sass', '.css', '.less', '.ts', '.tsx', '.js', '.jsx', '.mjs']);
const DOC_EXTS = new Set(['.md']);

const TINT_RE = /(--xh-(?:[a-z0-9_]|[#$]\{[^}]*\}|-)*?)-trans([12])(?![a-z0-9_-])/g;
const ALPHA_RE = /--xh-intent-a([12])(?![a-z0-9_-])/g;
const TINTS = {1: 'tint', 2: 'tint-strong'};
const ALPHAS = {1: '--xh-tint-alpha', 2: '--xh-tint-strong-alpha'};

//------------------------------------------------------------------
// Argument parsing and file walking
//------------------------------------------------------------------
const USAGE = `Usage: node node_modules/@xh/hoist/docs/codemod/v93/codemod-color-tints.mjs [--dry] [--exclude <path>] [path ...]

  --dry             Report what would change and list the files, but write nothing.
  --exclude <path>  Skip a file or folder. Repeat it for more.
  path              Files or folders to walk. Defaults to ./client-app/src if present, else the
                    current directory. Pass \`src\` when running from client-app.`;

function fail(msg) {
    console.error(`${msg}\n\n${USAGE}`);
    process.exit(1);
}

const args = process.argv.slice(2);
if (args.includes('--help') || args.includes('-h')) {
    console.log(USAGE);
    process.exit(0);
}
let dry = false;
const excludes = [];
const roots = [];
for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry') {
        dry = true;
    } else if (arg === '--exclude') {
        if (i + 1 >= args.length) fail('--exclude needs a path.');
        excludes.push(path.resolve(args[++i]));
    } else if (arg.startsWith('-')) {
        fail(`Unknown option ${arg}.`);
    } else if (!existsSync(arg)) {
        fail(`No such file or folder: ${arg}`);
    } else {
        roots.push(arg);
    }
}
if (!roots.length) roots.push(existsSync('client-app/src') ? 'client-app/src' : '.');

async function* walk(p) {
    const abs = path.resolve(p);
    if (excludes.some(e => abs === e || abs.startsWith(e + path.sep))) return;
    const stat = await fs.stat(abs);
    if (stat.isFile()) {
        yield abs;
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

const rename = line =>
    line.replace(TINT_RE, (m, base, n) => `${base}-${TINTS[n]}`).replace(ALPHA_RE, (m, n) => ALPHAS[n]);

async function processFile(file) {
    const ext = path.extname(file),
        isDoc = DOC_EXTS.has(ext);
    if (!isDoc && !CODE_EXTS.has(ext)) return 0;

    const lines = (await fs.readFile(file, 'utf8')).split('\n');
    let changed = 0;
    lines.forEach((original, i) => {
        const out = rename(original);
        if (out === original) return;
        if (isDoc) {
            const names = [...original.matchAll(TINT_RE), ...original.matchAll(ALPHA_RE)].map(m => m[0]);
            report.push(`${path.relative(process.cwd(), file)}:${i + 1}  names ${[...new Set(names)].join(', ')}\n      ${original.trim()}`);
            return;
        }
        lines[i] = out;
        changed++;
    });
    if (changed && !dry) await fs.writeFile(file, lines.join('\n'));
    return changed;
}

const changedFiles = [];
let lineCount = 0;
for (const root of roots) {
    for await (const file of walk(root)) {
        const n = await processFile(file);
        if (n) {
            changedFiles.push(`  ${path.relative(process.cwd(), file)} (${n} line(s))`);
            lineCount += n;
        }
    }
}
console.log(`${dry ? 'Would rewrite' : 'Rewrote'} ${lineCount} line(s) in ${changedFiles.length} file(s).`);
if (dry && changedFiles.length) console.log(changedFiles.join('\n'));
if (report.length) {
    console.log(`\n${report.length} line(s) to review by hand:\n`);
    console.log(report.join('\n'));
}
