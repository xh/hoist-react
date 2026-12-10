#!/usr/bin/env node
/*
 * One-shot codemod for the hoist-react v92 Blueprint class rename.
 *
 * v92 renders Hoist's desktop components with `xh-*` class names only - the `bp6-*` names Blueprint
 * used are gone from Hoist's markup and stylesheets. This codemod rewrites app stylesheets and
 * TypeScript class strings that target the old names:
 *
 *   1. Component classes with one Hoist equivalent are renamed everywhere they appear.
 *      `.bp6-button`  →  `.xh-button`,  `'bp6-tab'`  →  `'xh-tab-list__tab'`
 *
 *   2. Blueprint's generic modifiers - `bp6-minimal`, `bp6-active`, `bp6-disabled`,
 *      `bp6-intent-*` and the like - become a modifier of the component they sit on. In a
 *      stylesheet they are renamed when the same compound selector names that component, by its
 *      Blueprint or its Hoist class, as in
 *      `.bp6-button.bp6-minimal`  →  `.xh-button.xh-button--minimal`, and
 *      `.xh-button.bp6-minimal`   →  `.xh-button.xh-button--minimal`.
 *
 *   3. A `bp6-button` after `bp6-segmented-control` or Hoist's `xh-segmented-control` in the same
 *      selector is a SegmentedControl option, and becomes `xh-segmented-control__option`, with its
 *      modifiers.
 *
 *   4. A `bp6-heading` inside a dialog, drawer or menu header is that header's title, in the same
 *      selector or a nested block: `.bp6-dialog-header .bp6-heading`  →
 *      `.xh-dialog__header .xh-dialog__title`. The innermost header wins.
 *
 *   5. Hoist's own classes renamed in v92 are renamed everywhere they appear, in stylesheets and
 *      class strings: `xh-segmented-control-option`  →  `xh-segmented-control__option`, and its
 *      modifiers and label.
 *
 * Everything else is reported, not rewritten, with the file and line:
 *   - a generic modifier with no component class in its compound, such as `&.bp6-minimal` nested
 *     under a component rule or `bp6-active` alone in a class string;
 *   - a class with more than one Hoist equivalent, such as `bp6-input` (an InputGroup input or a
 *     TextArea), `bp6-overlay-backdrop` (a Dialog, Overlay or popover backdrop), or a
 *     `bp6-heading` outside a header;
 *   - a `bp6-button` nested inside a segmented control block in a stylesheet, a SegmentedControl
 *     option that a rule written on one line would have named;
 *   - a `bp6-button` renamed to `xh-button` under a class the app named for a segmented control,
 *     such as `.my-segmented .bp6-button`. If it styled an option, `xh-button` no longer matches;
 *   - a class Hoist never renders, such as `bp6-icon` or Blueprint's typography classes;
 *   - a `bp6-` class the rewrite did not reach, such as one in a string nested inside a template
 *     literal;
 *   - a Blueprint custom property, such as `var(--bp-intent-primary-rest)`. Hoist no longer
 *     defines them - use a value or an `--xh-*` variable;
 *   - a Hoist class removed in v92, such as `xh-toolbar__separator`;
 *   - a stylesheet rule on `bp6-popover-target`, which is renamed but often holds a layout
 *     workaround, such as `display: block`, that breaks Hoist's own target wrapper layout.
 * The upgrade notes' mapping table lists the Hoist name for each reported class.
 *
 * Markdown files are never rewritten. The script lists their lines that mention a `bp6-` class.
 *
 * Usage, from an app's `client-app` directory:
 *   node node_modules/@xh/hoist/docs/codemod/v92/codemod-bp6-classes.mjs [--dry]
 *       [--exclude <path>] [path ...]
 *
 * Paths default to `./client-app/src` if present, else the current directory - pass `src` when
 * running from `client-app`. Files are walked recursively, rewriting .scss/.sass/.css/.less/.ts/
 * .tsx/.js/.jsx/.mjs and reporting on .md. Skips node_modules, build/, dist/ and .git/. `--dry`
 * reports without writing. `--exclude` skips a file or folder - repeat it for more.
 *
 * Review the diff afterwards, work through every reported line, then load the app in both light
 * and dark themes.
 */
import {promises as fs, existsSync} from 'node:fs';
import path from 'node:path';

const EXCLUDED_DIRS = new Set(['node_modules', 'build', 'dist', '.git', '.idea', '.husky']);
const STYLE_EXTS = new Set(['.scss', '.sass', '.css', '.less']);
const CODE_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs']);
const DOC_EXTS = new Set(['.md']);

const INTENTS = ['primary', 'success', 'warning', 'danger'];
const intents = block => Object.fromEntries(INTENTS.map(i => [`intent-${i}`, `${block}--intent-${i}`]));

// Component classes with one Hoist equivalent, and the generic modifiers each takes. Keys drop the
// `bp6-` prefix.
const COMPONENTS = {
    'button': ['xh-button', {
        minimal: 'xh-button--minimal', outlined: 'xh-button--outlined', active: 'xh-button--active',
        disabled: 'xh-button--disabled', ...intents('xh-button')
    }],
    'button-group': ['xh-button-group', {
        minimal: 'xh-button-group--minimal', outlined: 'xh-button-group--outlined',
        vertical: 'xh-button-group--vertical', fill: 'xh-button-group--fill'
    }],
    'button-text': ['xh-button__text'],
    'menu': ['xh-menu-list'],
    'menu-item': ['xh-menu-item', {
        active: 'xh-menu-item--active', disabled: 'xh-menu-item--disabled', ...intents('xh-menu-item')
    }],
    'menu-item-icon': ['xh-menu-item__icon'],
    'menu-item-label': ['xh-menu-item__label'],
    'menu-header': ['xh-menu-header'],
    'menu-divider': ['xh-menu-divider'],
    'submenu-icon': ['xh-menu-item__submenu-icon'],
    'context-menu-popover': ['xh-context-menu'],
    'context-menu-backdrop': ['xh-context-menu__backdrop'],
    'popover': ['xh-popover__content-wrapper', {minimal: 'xh-popover__content-wrapper--minimal'}],
    'popover-content': ['xh-popover__content'],
    'popover-arrow': ['xh-popover__arrow'],
    'popover-arrow-border': ['xh-popover__arrow-border'],
    'popover-arrow-fill': ['xh-popover__arrow-fill'],
    'popover-target': ['xh-popover__target-wrapper'],
    'popover-open': ['xh-popover__target-wrapper--open'],
    'popover-transition-container': ['xh-popover__floating'],
    'popover-dismiss': ['xh-popover-dismiss'],
    'popover-match-target-width': ['xh-popover__content-wrapper--match-target-width'],
    'popover-placement-top': ['xh-popover__content-wrapper--top'],
    'popover-placement-bottom': ['xh-popover__content-wrapper--bottom'],
    'popover-placement-left': ['xh-popover__content-wrapper--left'],
    'popover-placement-right': ['xh-popover__content-wrapper--right'],
    'tooltip': ['xh-tooltip', {compact: 'xh-tooltip--compact', ...intents('xh-tooltip')}],
    'dialog': ['xh-dialog'],
    'dialog-header': ['xh-dialog__header'],
    'dialog-close-button': ['xh-dialog__close-button'],
    'overlay-scroll-container': ['xh-dialog__overlay'],
    'dialog-container': ['xh-dialog__container'],
    'drawer': ['xh-drawer'],
    'drawer-header': ['xh-drawer__header'],
    'toast': ['xh-toast', intents('xh-toast')],
    'toast-message': ['xh-toast__message'],
    'toast-container': ['xh-toast-container'],
    'toast-container-in-portal': ['xh-toast-container--portal'],
    'toast-container-inline': ['xh-toast-container--anchored'],
    'toast-container-top': ['xh-toast-container--top'],
    'toast-container-bottom': ['xh-toast-container--bottom'],
    'toast-container-left': ['xh-toast-container--left'],
    'toast-container-right': ['xh-toast-container--right'],
    'input-group': ['xh-input-group', {
        disabled: 'xh-input-group--disabled', 'read-only': 'xh-input-group--read-only', round: 'xh-input-group--round'
    }],
    'input-action': ['xh-input-group__right-element'],
    'input-left-container': ['xh-input-group__left-element'],
    'text-area': ['xh-text-area__input'],
    'control': ['xh-control', {
        disabled: 'xh-control--disabled', inline: 'xh-control--inline',
        'align-left': 'xh-control--align-left', 'align-right': 'xh-control--align-right'
    }],
    'checkbox': ['xh-control--checkbox'],
    'switch': ['xh-control--switch'],
    'radio': ['xh-control--radio'],
    'control-indicator': ['xh-control__indicator'],
    'control-input': ['xh-control__input'],
    'control-group': ['xh-control-group'],
    'numeric-input': ['xh-numeric-input'],
    'radio-group': ['xh-radio-input'],
    'segmented-control': ['xh-segmented-control__options'],
    'slider': ['xh-slider__body', {
        disabled: 'xh-slider__body--disabled', vertical: 'xh-slider__body--vertical'
    }],
    'slider-unlabeled': ['xh-slider__body--unlabeled'],
    'slider-track': ['xh-slider__track'],
    'slider-progress': ['xh-slider__progress', intents('xh-slider__progress')],
    'slider-handle': ['xh-slider__handle', {
        start: 'xh-slider__handle--start', end: 'xh-slider__handle--end', active: 'xh-slider__handle--active'
    }],
    'slider-label': ['xh-slider__label'],
    'slider-axis': ['xh-slider__axis'],
    'tabs': ['xh-tab-list', {vertical: 'xh-tab-list--vertical'}],
    'tab-list': ['xh-tab-list__tabs'],
    'tab': ['xh-tab-list__tab'],
    'tab-indicator-wrapper': ['xh-tab-list__indicator-wrapper'],
    'tab-indicator': ['xh-tab-list__indicator'],
    'navbar': ['xh-appbar'],
    'navbar-group': ['xh-appbar__group', {'align-left': 'xh-appbar__group--left', 'align-right': 'xh-appbar__group--right'}],
    'navbar-divider': ['xh-separator'],
    'overflow-list': ['xh-overflow-list'],
    'overflow-list-spacer': ['xh-overflow-list__spacer'],
    'dark': ['xh-dark'],
    'focus-disabled': ['xh-focus-disabled']
};

// Classes with more than one Hoist equivalent, reported with a hint.
const AMBIGUOUS = {
    'input': '`xh-input-group__input` on an InputGroup input, `xh-text-area__input` on a TextArea',
    'overlay': '`xh-dialog__overlay` on a Dialog, `xh-drawer__overlay` on a Drawer',
    'overlay-content': '`xh-dialog__container` on a Dialog, `xh-drawer__container` on a Drawer',
    'overlay-backdrop': '`xh-dialog__backdrop` on a Dialog, `xh-drawer__backdrop` on a Drawer, `xh-popover__content-overlay` on a Popover',
    'overlay-open': 'nothing on the overlay itself, `xh-overlay-open` on the body',
    'heading': '`xh-dialog__title` on a dialog title, `xh-drawer__title` on a drawer title, `xh-menu-header__title` on a menu heading'
};

// Hoist's own classes renamed in v92, rewritten wherever they appear.
const HOIST_RENAMES = {
    'xh-segmented-control-option': 'xh-segmented-control__option',
    'xh-segmented-control-option--selected': 'xh-segmented-control__option--selected',
    'xh-segmented-control-option__label': 'xh-segmented-control__option-text',
    ...Object.fromEntries(INTENTS.map(i => [`xh-segmented-control-option--${i}`, `xh-segmented-control__option--intent-${i}`]))
};
const HOIST_RENAMED = new RegExp(`(?<![\\w-])(${Object.keys(HOIST_RENAMES).join('|')})(?![\\w-])`, 'g');
const renameHoistClasses = line => line.replace(HOIST_RENAMED, name => HOIST_RENAMES[name]);

// Hoist's own classes removed in v92, reported with a hint.
const HOIST_REMOVED = {
    'xh-toolbar__separator': 'Toolbar separators are now a shared `xh-separator` - target `.xh-toolbar .xh-separator`'
};
const HOIST_REMOVED_RE = new RegExp(`(?<![\\w-])(${Object.keys(HOIST_REMOVED).join('|')})(?![\\w-])`, 'g');

// The modifiers of each Hoist class that takes them, so a compound that already names the Hoist
// class, such as `.xh-button.bp6-minimal`, resolves its modifiers as `.bp6-button.bp6-minimal` does.
const HOIST_BLOCK_MODS = Object.fromEntries(Object.values(COMPONENTS).filter(([, mods]) => mods));

// Generic modifiers - renamed only beside a component class in the same compound selector.
const MODIFIERS = new Set([
    'minimal', 'outlined', 'active', 'disabled', 'fill', 'vertical', 'inline', 'small', 'large',
    'compact', 'round', 'read-only', 'align-left', 'align-right', 'start', 'end', ...INTENTS.map(i => `intent-${i}`)
]);

//------------------------------------------------------------------
// Argument parsing and file walking
//------------------------------------------------------------------
const USAGE = `Usage: node node_modules/@xh/hoist/docs/codemod/v92/codemod-bp6-classes.mjs [--dry] [--exclude <path>] [path ...]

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

// One compound selector - a run of simple selectors with no combinator between them.
const COMPOUND = /(?:&|[\w-]*)(?:[.#][\w-]+|\[[^\]]*\]|::?[\w-]+(?:\([^)]*\))?)+/g;

function rewriteCompound(compound) {
    const classes = [...compound.matchAll(/\.bp6-([\w-]+)/g)].map(m => m[1]);
    const anchor = classes.find(c => COMPONENTS[c]);
    const hoistBlock = [...compound.matchAll(/\.(xh-[\w-]+)/g)].map(m => m[1]).find(c => HOIST_BLOCK_MODS[c]);
    const mods = (anchor && COMPONENTS[anchor][1]) ?? HOIST_BLOCK_MODS[hoistBlock] ?? {};
    const unresolved = [];
    const out = compound.replace(/\.bp6-([\w-]+)/g, (whole, name) => {
        if (COMPONENTS[name]) return '.' + COMPONENTS[name][0];
        if (MODIFIERS.has(name) && mods[name]) return '.' + mods[name];
        unresolved.push(name);
        return whole;
    });
    return {out, unresolved};
}

// A SegmentedControl option was a bp6-button inside bp6-segmented-control, as a child or any
// descendant within the same selector. Hoist's own root class, with or without a modifier, names
// the control too. An option's bp6-minimal marked an unselected option - Hoist marks the selected
// one instead.
const SEGMENTED_CLASS = '\\.(?:bp6-segmented-control|xh-segmented-control(?:--[\\w-]+)?)(?![\\w-])';
const SEGMENT_OPTION = new RegExp(
    `(${SEGMENTED_CLASS}[^,{}]*?)\\.bp6-button(?![\\w-])((?:\\.bp6-[\\w-]+|:not\\(\\.bp6-[\\w-]+\\)|::?[\\w-]+(?:\\([^)]*\\))?)*)`,
    'g'
);
const SEGMENTED = new RegExp(SEGMENTED_CLASS);
// A class the app named for a segmented control, such as `.my-segmented`. A bp6-button under it
// is likely an option, but the name alone does not prove it, so the rename is reported.
const SEGMENTED_NAME = /segmented/i;
const BUTTON = /^\.bp6-button(?![\w-])/;
const OPTION = '.xh-segmented-control__option';
function rewriteSegmentOption(line) {
    return line.replace(SEGMENT_OPTION, (whole, pre, rest) =>
        `${pre}${OPTION}` +
        rest
            .replace(/:not\(\.bp6-minimal\)/g, `${OPTION}--selected`)
            .replace(/\.bp6-minimal/g, `:not(${OPTION}--selected)`)
            .replace(/\.bp6-disabled/g, `${OPTION}--disabled`)
    );
}

/**
 * Track a stylesheet's open blocks across lines, so a rule nested in SCSS can be resolved by the
 * blocks around it, which a one-line regex cannot see. `state` holds the stack of open blocks and
 * the text of the selector being read. `classify` maps a selector to its context, or null. Each
 * block takes the context of the first selector in its list that has one.
 *
 * Returns the innermost context around the first match of `target` on this line, or null.
 */
function scanBlock(line, state, classify, target) {
    let found = null;
    // Ignore comments, so their braces and class names do not count.
    line = line.replace(/\/\*.*?\*\//g, '').replace(/\/\/.*$/, '');
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '{') {
            state.stack.push(state.listCtx ?? classify(state.sel));
            state.sel = '';
            state.listCtx = null;
        } else if (ch === ',') {
            state.listCtx ??= classify(state.sel);
            state.sel = '';
        } else if (ch === '}' || ch === ';') {
            if (ch === '}') state.stack.pop();
            state.sel = '';
            state.listCtx = null;
        } else {
            if (found == null && target.test(line.slice(i))) {
                found = classify(state.sel) ?? state.stack.findLast(ctx => ctx != null) ?? null;
            }
            state.sel += ch;
        }
    }
    return found;
}
const newScanState = () => ({stack: [], sel: '', listCtx: null});
const segmentedIn = test => sel => test.test(sel) || null;

// Blueprint titled a dialog, drawer or menu header with a `bp6-heading`. Hoist renders a title
// class of its own in each.
const HEADING = /\.bp6-heading(?![\w-])/g;
const HEADING_START = /^\.bp6-heading(?![\w-])/;
const HEADING_CONTEXTS = [
    [/\.(?:bp6-dialog-header|xh-dialog__header)(?![\w-])/g, 'xh-dialog__title'],
    [/\.(?:bp6-drawer-header|xh-drawer__header)(?![\w-])/g, 'xh-drawer__title'],
    [/\.(?:bp6-menu-header|xh-menu-header)(?![\w-])/g, 'xh-menu-header__title']
];

/** The title class for the last header named in a selector, or null. */
function headingTitle(sel) {
    let title = null, at = -1;
    for (const [re, t] of HEADING_CONTEXTS) {
        for (const m of sel.matchAll(re)) {
            if (m.index > at) [at, title] = [m.index, t];
        }
    }
    return title;
}

/**
 * Rename each `.bp6-heading` that follows a header in its selector, or else sits in a header
 * block, given as `nestedTitle`.
 */
function rewriteHeading(line, nestedTitle = null) {
    return line.replace(HEADING, (whole, offset) => {
        const title = headingTitle(line.slice(0, offset).split(/[,{}]/).pop()) ?? nestedTitle;
        return title ? '.' + title : whole;
    });
}

function rewriteStyleLine(line, nestedTitle) {
    const unresolved = [];
    const out = rewriteHeading(rewriteSegmentOption(line), nestedTitle).replace(COMPOUND, compound => {
        if (!compound.includes('.bp6-')) return compound;
        const r = rewriteCompound(compound);
        unresolved.push(...r.unresolved);
        return r.out;
    });
    return {out, unresolved};
}

function rewriteCodeLine(line) {
    const unresolved = [];
    // Class tokens inside string and template literals.
    const out = line.replace(/(['"`])((?:(?!\1).)*?)\1/g, (whole, q, body) => {
        if (!body.includes('bp6-')) return whole;
        const next = rewriteHeading(rewriteSegmentOption(body)).replace(/(^|[\s.])bp6-([\w-]+)/g, (m, pre, name) => {
            if (COMPONENTS[name]) return pre + COMPONENTS[name][0];
            unresolved.push(name);
            return m;
        });
        return q + next + q;
    });
    return {out, unresolved};
}

// A stylesheet rule on Blueprint's popover target, often a layout workaround that breaks under Hoist.
const POPOVER_TARGET_RE = /(?<![\w-])bp6-popover-target(?![\w-])/;

function explain(name) {
    if (AMBIGUOUS[name]) return `\`bp6-${name}\` has more than one Hoist name: ${AMBIGUOUS[name]}`;
    if (COMPONENTS[name])
        return `\`bp6-${name}\` was not rewritten here - its Hoist name is \`${COMPONENTS[name][0]}\``;
    if (MODIFIERS.has(name) || /^intent-/.test(name))
        return `\`bp6-${name}\` is a generic modifier - use the modifier of the component it sits on`;
    return `\`bp6-${name}\` has no Hoist equivalent - Hoist never renders it`;
}

async function processFile(file) {
    const ext = path.extname(file);
    const isStyle = STYLE_EXTS.has(ext), isCode = CODE_EXTS.has(ext), isDoc = DOC_EXTS.has(ext);
    if (!isStyle && !isCode && !isDoc) return 0;
    const text = await fs.readFile(file, 'utf8');
    if (!/bp6-|--bp-|xh-segmented-control-option|xh-toolbar__separator/.test(text)) return 0;
    const lines = text.split('\n');
    const segState = newScanState(), namedSegState = newScanState(), headingState = newScanState();
    let changed = 0;
    lines.forEach((original, i) => {
        if (isDoc) {
            if (/bp6-/.test(original)) note(file, i + 1, original, 'mentions a `bp6-` class');
            return;
        }
        const line = renameHoistClasses(original);
        // Scan every style line, so the block stack stays in step with the file's braces.
        const optionsDone = rewriteSegmentOption(line);
        const nestedOption = isStyle && !!scanBlock(optionsDone, segState, segmentedIn(SEGMENTED), BUTTON);
        const namedOption = isStyle
            ? !!scanBlock(optionsDone, namedSegState, segmentedIn(SEGMENTED_NAME), BUTTON)
            : /segmented.*bp6-button(?![\w-])/i.test(optionsDone);
        const nestedTitle = isStyle ? scanBlock(optionsDone, headingState, headingTitle, HEADING_START) : null;
        for (const [, name] of line.matchAll(HOIST_REMOVED_RE)) note(file, i + 1, line, `\`${name}\` is gone. ${HOIST_REMOVED[name]}`);
        if (isStyle && POPOVER_TARGET_RE.test(line)) note(file, i + 1, line, '`bp6-popover-target` becomes `xh-popover__target-wrapper`, which Hoist lays out itself. Delete layout rules here that worked around Blueprint, such as `display: block` - see the upgrade notes');
        if (/var\(--bp6?-/.test(line)) note(file, i + 1, line, 'reads a Blueprint custom property, which Hoist no longer defines');
        let out = line;
        if (line.includes('bp6-')) {
            if (nestedOption) {
                note(file, i + 1, line, '`bp6-button` inside a segmented control block is a SegmentedControl option - use `xh-segmented-control__option`, and see the upgrade notes for its modifiers');
            } else {
                const r = isStyle ? rewriteStyleLine(line, nestedTitle) : rewriteCodeLine(line);
                out = r.out;
                // Also report any bp6- class left in place that the rewrite did not see, such as one
                // in a string nested inside a template literal.
                const left = [...out.matchAll(/(?<![\w-])bp6-([\w-]+)/g)].map(m => m[1]);
                for (const name of new Set([...r.unresolved, ...left])) note(file, i + 1, out, explain(name));
                if (namedOption && out !== optionsDone) {
                    note(file, i + 1, out, '`bp6-button` became `xh-button` under a class named for a segmented control. A SegmentedControl option no longer renders `xh-button` - if this styles one, use `xh-segmented-control__option`');
                }
            }
        }
        if (out !== original) {
            lines[i] = out;
            changed++;
        }
    });
    if (changed && !dry) await fs.writeFile(file, lines.join('\n'));
    return changed;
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
