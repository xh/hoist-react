#!/usr/bin/env node
/*
 * One-shot codemod for the hoist-react v92 input box CSS variable rename.
 *
 * v92 names the variables that draw an input's edge for the input, not for FormField. They move
 * from `--xh-form-field-*` to `--xh-input-*`, and each is named for the color or width an app sets
 * (see RENAMES below):
 *
 *   `--xh-form-field-box-shadow-color-top`  →  `--xh-input-border-color`
 *   `--xh-form-field-focused-border-color`  →  `--xh-input-focused-border-color`
 *   `--xh-form-field-invalid-box-shadow`    →  `--xh-input-invalid-box-shadow`
 *
 * The `-top` and `-bottom` edge colors merge into `--xh-input-border-color`. A rule that set both
 * to the same value keeps one declaration. A rule that set them to different values is reported,
 * so you can pick one.
 *
 * The FormField label, message and layout variables, and the validation message colors such as
 * `--xh-form-field-invalid-text-color`, keep their names.
 *
 * Everything else is reported, not rewritten, with the file and line:
 *   - a name built with interpolation, such as `--xh-form-field-#{$state}-box-shadow` in SCSS or
 *     `--xh-form-field-${state}-box-shadow` in a template literal;
 *   - a Markdown line that names an old variable. Markdown files are never rewritten, so a
 *     changelog keeps the names it was written with.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v92/codemod-css-vars.mjs [--dry]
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
const STYLE_EXTS = new Set(['.scss', '.sass', '.css', '.less']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);
const DOC_EXTS = new Set(['.md']);

// Renamed variables, old → new.
const RENAMES = {
    '--xh-form-field-box-shadow': '--xh-input-box-shadow',
    '--xh-form-field-box-shadow-color-bottom': '--xh-input-border-color',
    '--xh-form-field-box-shadow-color-top': '--xh-input-border-color',
    '--xh-form-field-focused-border-color': '--xh-input-focused-border-color',
    '--xh-form-field-focused-box-shadow': '--xh-input-focused-box-shadow',
    // Added in a v92 snapshot, and renamed before release.
    '--xh-form-field-hover-box-shadow': '--xh-input-hover-box-shadow'
};
for (const state of ['info', 'invalid', 'warning']) {
    for (const prop of ['border', 'border-color', 'border-width', 'box-shadow']) {
        RENAMES[`--xh-form-field-${state}-${prop}`] = `--xh-input-${state}-${prop}`;
    }
}
const MERGED = '--xh-input-border-color';

//------------------------------------------------------------------
// Argument parsing and file walking
//------------------------------------------------------------------
const USAGE = `Usage: node node_modules/@xh/hoist/docs/codemod/v92/codemod-css-vars.mjs [--dry] [--exclude <path>] [path ...]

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
const note = (file, lineNo, line, msg) =>
    report.push(`${path.relative(process.cwd(), file)}:${lineNo}  ${msg}\n      ${line.trim()}`);

const NAME_RE = /--xh-form-field-[a-z0-9-]*[a-z0-9]/g;
const INTERPOLATED_RE = /--xh-form-field-[#$]\{/;
const TOKEN_RE = new RegExp(`[{}]|${MERGED}\\s*:([^;{}]*)`, 'g');

const rename = line => line.replace(NAME_RE, name => RENAMES[name] ?? name);

async function processFile(file) {
    const ext = path.extname(file),
        isStyle = STYLE_EXTS.has(ext),
        isDoc = DOC_EXTS.has(ext);
    if (!isStyle && !isDoc && !CODE_EXTS.has(ext)) return 0;

    const src = await fs.readFile(file, 'utf8'),
        lines = src.split('\n');
    // The value of the merged edge color declared in each open block, by block depth.
    const blocks = [new Map()];
    let changed = 0;
    lines.forEach((original, i) => {
        const names = [...original.matchAll(NAME_RE)].map(m => m[0]).filter(n => RENAMES[n]);
        if (isDoc) {
            if (names.length) note(file, i + 1, original, `names ${[...new Set(names)].join(', ')}`);
            return;
        }
        if (INTERPOLATED_RE.test(original)) {
            note(file, i + 1, original, 'builds a `--xh-form-field-*` name with interpolation - rename it by hand');
        }
        let out = rename(original);
        if (isStyle) out = mergeEdgeColor(out, original, blocks, file, i + 1);
        if (out !== original) {
            lines[i] = out;
            changed++;
        }
    });
    if (changed && !dry) {
        await fs.writeFile(file, lines.filter(l => l !== null).join('\n'));
    }
    return changed;
}

// The `-top` and `-bottom` edge colors both become `--xh-input-border-color`. Drop a second
// declaration with the same value in the same rule, and report one with a different value.
// Returns null for a line to drop.
function mergeEdgeColor(line, original, blocks, file, lineNo) {
    const code = line.replace(/\/\*.*?\*\/|\/\/.*$/g, '');
    let out = line;
    for (const m of code.matchAll(TOKEN_RE)) {
        if (m[0] === '{') {
            blocks.push(new Map());
        } else if (m[0] === '}') {
            if (blocks.length > 1) blocks.pop();
        } else {
            const block = blocks[blocks.length - 1],
                value = m[1].trim(),
                prior = block.get(MERGED);
            if (prior == null) {
                block.set(MERGED, value);
            } else if (prior !== value) {
                note(file, lineNo, original, `sets ${MERGED} twice in one rule, to different values - keep one`);
            } else if (code.trim() === m[0].trim() + ';') {
                out = null;
            } else {
                note(file, lineNo, original, `declares ${MERGED} twice in one rule - remove one`);
            }
        }
    }
    return out;
}

const changedFiles = [];
let lines = 0;
for (const root of roots) {
    for await (const file of walk(root)) {
        const n = await processFile(file);
        if (n) {
            changedFiles.push(`  ${path.relative(process.cwd(), file)} (${n} line(s))`);
            lines += n;
        }
    }
}
console.log(`${dry ? 'Would rewrite' : 'Rewrote'} ${lines} line(s) in ${changedFiles.length} file(s).`);
if (dry && changedFiles.length) console.log(changedFiles.join('\n'));
if (report.length) {
    console.log(`\n${report.length} line(s) to review by hand:\n`);
    console.log(report.join('\n'));
}
