#!/usr/bin/env node
/*
 * One-shot codemod for the hoist-react v92 import moves.
 *
 * v92 shares its buttons and most of its inputs between desktop and mobile, and replaces
 * Blueprint with Hoist's own components. The names below keep their API and move to a new package
 * (see MOVES below):
 *
 *   - shared buttons, from the desktop and mobile `cmp/button` and `cmp/menu` packages to
 *     `@xh/hoist/cmp/button`;
 *   - shared inputs, from the desktop and mobile `cmp/input` packages to `@xh/hoist/cmp/input`;
 *   - mobile `popover`, from `@xh/hoist/mobile/cmp/popover` to `@xh/hoist/cmp/popover`;
 *   - `dialog` and its parts, from `@xh/hoist/desktop/cmp/dialog` to `@xh/hoist/cmp/dialog`;
 *   - the parts of `@xh/hoist/kit/blueprint` with a Hoist component of the same name: `dialog` and
 *     its body and footer parts, `popover`, `tooltip`, `callout`, `useHotkeys`, `HotkeyConfig` and
 *     `showContextMenu`;
 *   - `showContextMenu` imported from Hoist's internal `desktop/cmp/contextmenu/impl` path, to
 *     `@xh/hoist/desktop/cmp/contextmenu`.
 *
 * This codemod rewrites named imports and re-exports. It takes each moved name out of its old
 * statement and adds it to a statement for the new package - one the file already has, or a new
 * one placed above the old statement. A name that did not move stays where it is.
 *
 *   import {button, colChooserButton} from '@xh/hoist/desktop/cmp/button';
 *     →  import {button} from '@xh/hoist/cmp/button';
 *        import {colChooserButton} from '@xh/hoist/desktop/cmp/button';
 *
 * Everything else is reported, not rewritten, with the file and line:
 *   - a name left on `@xh/hoist/kit/blueprint`, such as `menuItem` or `bpCard`. Its replacement has
 *     another name or other props - see the Step 2 table of the upgrade notes;
 *   - an import from `@blueprintjs/*`;
 *   - a name an old package no longer exports and no other package took;
 *   - a name on `@xh/hoist/mobile/cmp/dialog`. The shared `dialog` takes other props;
 *   - an old package imported in another form, such as `import * as` or a dynamic `import()`, or
 *     by a path below it;
 *   - an import statement with a comment inside its braces, which this codemod does not parse.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v92/codemod-imports.mjs [--dry]
 *       [--exclude <path>] [path ...]
 *
 * Paths default to `./client-app/src` if present, else the current directory - pass `src` when
 * running from `client-app`. Files are walked recursively, rewriting .ts/.tsx/.js/.jsx/.mjs. Skips
 * node_modules, build/, dist/ and .git/. `--dry` reports without writing, and its line numbers are
 * those of the rewritten files. `--exclude` skips a file or folder - repeat it for more.
 *
 * A new statement lists its names in alphabetical order, and wraps past 100 columns. Run the app's
 * formatter and lint afterwards, then its typecheck, which finds any prop that changed.
 */
import {promises as fs, existsSync} from 'node:fs';
import path from 'node:path';

const EXCLUDED_DIRS = new Set(['node_modules', 'build', 'dist', '.git', '.idea', '.husky']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);
const PRINT_WIDTH = 100;

// A component, its factory and its props type.
const cmp = (...names) =>
    names.flatMap(name => [name, name[0].toLowerCase() + name.slice(1), `${name}Props`]);

const BUTTONS = [
    ...cmp(
        'Button', 'ButtonGroup', 'ColAutosizeButton', 'ExpandCycleButton', 'FeedbackButton',
        'LogoutButton', 'OptionsButton', 'RefreshButton', 'RestoreDefaultsButton', 'ThemeToggleButton'
    ),
    'ButtonDefaults'
];
const MENU_BUTTONS = cmp('MenuButton');
const INPUTS = [
    ...cmp(
        'Checkbox', 'NumberInput', 'RadioInput', 'SearchInput', 'Select', 'SwitchInput', 'TextArea',
        'TextInput'
    ),
    'MENU_PORTAL_ID', 'RadioOption', 'TextInputModel'
];

const DIALOGS = [...cmp('Dialog'), 'DialogBody', 'dialogBody', 'DialogFooter', 'dialogFooter',
    'DialogFooterActions', 'dialogFooterActions'];

const to = (module, names) => Object.fromEntries(names.map(name => [name, module]));

// Old package → {name → new package}, for each name that moved with its API unchanged.
const MOVES = {
    '@xh/hoist/desktop/cmp/button': to('@xh/hoist/cmp/button', BUTTONS),
    '@xh/hoist/mobile/cmp/button': to('@xh/hoist/cmp/button', BUTTONS),
    '@xh/hoist/desktop/cmp/menu': to('@xh/hoist/cmp/button', MENU_BUTTONS),
    '@xh/hoist/mobile/cmp/menu': to('@xh/hoist/cmp/button', MENU_BUTTONS),
    '@xh/hoist/desktop/cmp/input': to('@xh/hoist/cmp/input', INPUTS),
    '@xh/hoist/mobile/cmp/input': to('@xh/hoist/cmp/input', INPUTS),
    '@xh/hoist/mobile/cmp/popover': to('@xh/hoist/cmp/popover', cmp('Popover')),
    // The desktop package Hoist's own dialog had in v92 snapshots, before it became shared.
    '@xh/hoist/desktop/cmp/dialog': to('@xh/hoist/cmp/dialog', DIALOGS),
    '@xh/hoist/kit/blueprint': {
        ...to('@xh/hoist/cmp/dialog', DIALOGS),
        ...to('@xh/hoist/cmp/popover', ['Popover', 'popover']),
        ...to('@xh/hoist/cmp/tooltip', ['Tooltip', 'tooltip']),
        ...to('@xh/hoist/cmp/callout', ['Callout', 'callout']),
        ...to('@xh/hoist/desktop/hooks', ['HotkeyConfig', 'useHotkeys']),
        ...to('@xh/hoist/desktop/cmp/contextmenu', ['showContextMenu'])
    },
    // Hoist's own function, at the internal path it had in v92 snapshots before it became public.
    '@xh/hoist/desktop/cmp/contextmenu/impl/ShowContextMenu': to(
        '@xh/hoist/desktop/cmp/contextmenu',
        ['ContextMenuOffset', 'showContextMenu']
    )
};

// Packages and files removed in v92. Any name left on one has no export to resolve to.
const GONE = new Set([
    '@xh/hoist/desktop/cmp/contextmenu/impl/ShowContextMenu',
    '@xh/hoist/desktop/cmp/dialog',
    '@xh/hoist/kit/blueprint',
    '@xh/hoist/mobile/cmp/dialog',
    '@xh/hoist/mobile/cmp/menu',
    '@xh/hoist/mobile/cmp/popover'
]);

// Names a surviving package no longer exports, with no other package to move them to.
const REMOVED = {
    '@xh/hoist/desktop/cmp/menu': ['swallowContextMenu']
};

// The package a statement imports from. A path below a removed package, such as
// `@xh/hoist/kit/blueprint/Wrappers`, held the same names as the package itself.
const packageOf = module => [...GONE].find(it => module.startsWith(`${it}/`)) ?? module;

const OLD_MODULES = [...new Set([...Object.keys(MOVES), ...GONE])];
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// An old package named in quotes, alone or by a path below it.
const OLD_MODULE_RE = new RegExp(`(['"\`])(${OLD_MODULES.map(escapeRe).join('|')})(/[^'"\`]*)?\\1`);

//------------------------------------------------------------------
// Argument parsing and file walking
//------------------------------------------------------------------
const USAGE = `Usage: node node_modules/@xh/hoist/docs/codemod/v92/codemod-imports.mjs [--dry] [--exclude <path>] [path ...]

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
// Parsing and formatting
//------------------------------------------------------------------
// A named import or re-export: `import {a, type B as C} from 'x';`, on one line or several.
const STATEMENT = /^([ \t]*)(import|export)(\s+type)?\s*\{([^}]*)\}\s*from\s*(['"])([^'"\n]+)\5(;?)/gm;

/** The names between a statement's braces, or null if this codemod cannot read them. */
function parseSpecs(body) {
    if (/\/\/|\/\*/.test(body)) return null;
    const ret = [];
    for (const raw of body.split(',').map(it => it.trim().replace(/\s+/g, ' '))) {
        if (!raw) continue;
        const match = raw.match(/^(?:type )?([\w$]+)(?: as [\w$]+)?$/);
        if (!match) return null;
        ret.push({raw, name: match[1]});
    }
    return ret;
}

function parseStatements(text) {
    return [...text.matchAll(STATEMENT)].map(m => {
        const [whole, indent, keyword, type, body, quote, module, semi] = m;
        return {
            start: m.index,
            end: m.index + whole.length,
            indent,
            keyword,
            typeOnly: !!type,
            quote,
            module,
            semi,
            specs: parseSpecs(body)
        };
    });
}

function format({indent, keyword, typeOnly, quote, module, semi}, specs) {
    const head = `${indent}${keyword}${typeOnly ? ' type' : ''} {`,
        tail = `} from ${quote}${module}${quote}${semi}`,
        oneLine = head + specs.map(it => it.raw).join(', ') + tail;
    if (oneLine.length <= PRINT_WIDTH) return oneLine;
    return `${head}\n${specs.map(it => `${indent}    ${it.raw}`).join(',\n')}\n${indent}${tail}`;
}

// Order names without regard to case, with `Button` ahead of `button`.
function compareSpecs(a, b) {
    const la = a.name.toLowerCase(), lb = b.name.toLowerCase();
    return la < lb ? -1 : la > lb ? 1 : a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/** Add a name to a statement's list. A list in alphabetical order stays in order. */
function addSpec(specs, spec) {
    if (specs.some(it => it.raw === spec.raw)) return;
    const sorted = specs.every((it, i) => i === 0 || compareSpecs(specs[i - 1], it) <= 0);
    if (!sorted) {
        specs.push(spec);
        return;
    }
    const at = specs.findIndex(it => compareSpecs(spec, it) < 0);
    specs.splice(at < 0 ? specs.length : at, 0, spec);
}

//------------------------------------------------------------------
// Rewriting
//------------------------------------------------------------------
/** Move each moved name to a statement for its new package. Returns the new text and a count. */
function rewrite(text) {
    const statements = parseStatements(text),
        // Statement → its new list of names, and the new statements to place above it.
        edits = new Map(),
        newStatements = new Map();
    let moved = 0;

    const editOf = statement => {
        if (!edits.has(statement)) edits.set(statement, {specs: [...statement.specs], above: []});
        return edits.get(statement);
    };

    for (const statement of statements) {
        const moves = MOVES[packageOf(statement.module)];
        if (!moves || !statement.specs) continue;
        const moving = statement.specs.filter(it => moves[it.name]);
        if (!moving.length) continue;

        const edit = editOf(statement);
        edit.specs = edit.specs.filter(it => !moves[it.name]);
        for (const spec of moving) {
            const module = moves[spec.name],
                key = [statement.keyword, statement.typeOnly, module].join('|'),
                existing = statements.find(
                    it =>
                        it.specs &&
                        it.module === module &&
                        it.keyword === statement.keyword &&
                        it.typeOnly === statement.typeOnly
                );
            if (existing) {
                addSpec(editOf(existing).specs, spec);
            } else {
                if (!newStatements.has(key)) {
                    const created = {statement: {...statement, module}, specs: []};
                    newStatements.set(key, created);
                    edit.above.push(created);
                }
                addSpec(newStatements.get(key).specs, spec);
            }
            moved++;
        }
    }
    if (!moved) return {text, moved};

    let out = '',
        pos = 0;
    for (const statement of statements) {
        const edit = edits.get(statement);
        if (!edit) continue;
        const parts = edit.above.map(it => format(it.statement, it.specs));
        if (edit.specs.length) parts.push(format(statement, edit.specs));
        out += text.slice(pos, statement.start) + parts.join('\n');
        pos = statement.end;
        // A statement with no names left goes, with its line.
        if (!parts.length) pos += text.slice(pos).match(/^[ \t]*\r?\n/)?.[0].length ?? 0;
    }
    return {text: out + text.slice(pos), moved};
}

//------------------------------------------------------------------
// Reporting
//------------------------------------------------------------------
const report = [];
const STEP_2 = 'see the Step 2 table of the upgrade notes';
// Removed packages whose names have a replacement with another name or other props.
const REPLACED = {
    '@xh/hoist/kit/blueprint': STEP_2,
    '@xh/hoist/mobile/cmp/dialog':
        'use the ones in `@xh/hoist/cmp/dialog`, which take other props. See Step 3 of the upgrade notes'
};
const ticks = names => names.map(it => `\`${it}\``).join(', ');

/** List what the rewrite left for a developer, by the line numbers of the rewritten text. */
function review(file, text) {
    const lines = text.split('\n'),
        covered = new Set(),
        lineOf = index => text.slice(0, index).split('\n').length,
        note = (lineNo, msg) =>
            report.push(
                `${path.relative(process.cwd(), file)}:${lineNo}  ${msg}\n      ${lines[lineNo - 1].trim()}`
            );

    for (const statement of parseStatements(text)) {
        const {specs} = statement,
            module = packageOf(statement.module),
            first = lineOf(statement.start),
            last = lineOf(statement.end),
            names = specs?.map(it => it.name) ?? [],
            isBlueprint = module.startsWith('@blueprintjs/');
        if (!isBlueprint && !MOVES[module] && !GONE.has(module)) continue;
        for (let i = first; i <= last; i++) covered.add(i);

        if (isBlueprint) {
            note(first, `imports from Blueprint, which Hoist no longer uses. Replace it - ${STEP_2}`);
        } else if (!specs) {
            note(first, `has a comment inside its braces. Move its names from \`${module}\` by hand`);
        } else if (REPLACED[module]) {
            note(first, `\`${module}\` is gone. Replace ${ticks(names)} - ${REPLACED[module]}`);
        } else if (GONE.has(module)) {
            note(first, `\`${module}\` is gone, and nothing replaces ${ticks(names)}`);
        } else {
            const removed = names.filter(it => REMOVED[module]?.includes(it));
            if (removed.length) note(first, `\`${module}\` no longer exports ${ticks(removed)}`);
        }
    }

    lines.forEach((line, i) => {
        if (covered.has(i + 1)) return;
        const old = line.match(OLD_MODULE_RE);
        if (/['"`]@blueprintjs\//.test(line)) {
            note(i + 1, `names a Blueprint package, which Hoist no longer uses. Replace it - ${STEP_2}`);
        } else if (old && GONE.has(old[2])) {
            note(i + 1, `names \`${old[2]}\`, which is gone`);
        } else if (old?.[3]) {
            note(i + 1, `imports from a path below \`${old[2]}\`. Check that the file is still there`);
        } else if (old) {
            note(i + 1, `imports \`${old[2]}\` in a form this codemod does not split. Check each name it uses`);
        }
    });
}

async function processFile(file) {
    if (!CODE_EXTS.has(path.extname(file))) return 0;
    const original = await fs.readFile(file, 'utf8');
    if (!/@blueprintjs\//.test(original) && !OLD_MODULES.some(it => original.includes(it))) return 0;
    const {text, moved} = rewrite(original);
    review(file, text);
    if (moved && !dry) await fs.writeFile(file, text);
    return moved;
}

const changedFiles = [];
let total = 0;
for (const root of roots) {
    for await (const file of walk(root)) {
        const n = await processFile(file);
        if (n) {
            changedFiles.push(`  ${path.relative(process.cwd(), file)} (${n} name(s))`);
            total += n;
        }
    }
}
console.log(`${dry ? 'Would move' : 'Moved'} ${total} name(s) in ${changedFiles.length} file(s).`);
if (dry && changedFiles.length) console.log(changedFiles.join('\n'));
if (report.length) {
    console.log(`\n${report.length} line(s) to review by hand:\n`);
    console.log(report.join('\n'));
}
