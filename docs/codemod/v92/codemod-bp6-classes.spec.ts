/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';

const CODEMOD = join(__dirname, 'codemod-bp6-classes.mjs');

/**
 * The v92 Blueprint class codemod. It runs as a script, so each case writes files to a temp
 * folder, runs the codemod over it, and checks the rewritten files and the printed report.
 */
describe('codemod-bp6-classes', () => {
    let dir: string;

    afterEach(() => rmSync(dir, {recursive: true, force: true}));

    function run(files: Record<string, string>, ...args: string[]) {
        dir = mkdtempSync(join(tmpdir(), 'codemod-bp6-classes-'));
        for (const [name, text] of Object.entries(files)) {
            mkdirSync(join(dir, dirname(name)), {recursive: true});
            writeFileSync(join(dir, name), text);
        }
        const output = execFileSync('node', [CODEMOD, ...args, 'src'], {cwd: dir, encoding: 'utf8'});
        return {output, read: (name: string) => readFileSync(join(dir, name), 'utf8')};
    }

    it('renames component classes and the modifiers beside them in a stylesheet', () => {
        const {read} = run({
            'src/app.scss':
                '.x .bp6-button.bp6-minimal:hover { color: red; }\n' +
                '.bp6-dark .bp6-menu > .bp6-menu-item.bp6-intent-danger { color: red; }\n' +
                '.bp6-tabs.bp6-vertical .bp6-tab[aria-selected=true] { color: red; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.x .xh-button.xh-button--minimal:hover { color: red; }\n' +
                '.xh-dark .xh-menu-list > .xh-menu-item.xh-menu-item--intent-danger { color: red; }\n' +
                '.xh-tab-list.xh-tab-list--vertical .xh-tab-list__tab[aria-selected=true] { color: red; }\n'
        );
    });

    it('renames the segmented control option classes Hoist renamed', () => {
        const {read} = run({
            'src/app.scss':
                '.xh-segmented-control-option.xh-segmented-control-option--selected { color: red; }\n' +
                '.xh-segmented-control-option--danger .xh-segmented-control-option__label { color: red; }\n',
            'src/Panel.ts': "el.querySelector('.xh-segmented-control-option--primary');\n"
        });
        expect(read('src/app.scss')).toBe(
            '.xh-segmented-control__option.xh-segmented-control__option--selected { color: red; }\n' +
                '.xh-segmented-control__option--intent-danger .xh-segmented-control__option-text { color: red; }\n'
        );
        expect(read('src/Panel.ts')).toBe(
            "el.querySelector('.xh-segmented-control__option--intent-primary');\n"
        );
    });

    it('maps the navbar divider to the shared separator, and reports the removed toolbar separator', () => {
        const {read, output} = run({
            'src/app.scss':
                '.bp6-navbar-divider { color: red; }\n' + '.xh-toolbar__separator { color: red; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.xh-separator { color: red; }\n' + '.xh-toolbar__separator { color: red; }\n'
        );
        expect(output).toContain('app.scss:2  `xh-toolbar__separator` is gone.');
    });

    it('keeps the weight of a paired selector by repeating the class', () => {
        const {read} = run({'src/app.scss': '.xh-button.bp6-button { color: red; }\n'});
        expect(read('src/app.scss')).toBe('.xh-button.xh-button { color: red; }\n');
    });

    it('renames a generic modifier beside the Hoist class of its component', () => {
        const {read, output} = run({
            'src/app.scss':
                '.xh-button.bp6-minimal:hover { color: red; }\n' +
                '.xh-menu-item.bp6-intent-danger { color: red; }\n' +
                '.xh-toolbar.bp6-minimal { color: red; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.xh-button.xh-button--minimal:hover { color: red; }\n' +
                '.xh-menu-item.xh-menu-item--intent-danger { color: red; }\n' +
                '.xh-toolbar.bp6-minimal { color: red; }\n'
        );
        expect(output).toContain('app.scss:3  `bp6-minimal` is a generic modifier');
        expect(output).not.toContain('app.scss:1');
    });

    it('turns a segmented control option into xh-segmented-control__option', () => {
        const {read} = run({
            'src/app.scss':
                '.bp6-segmented-control > .bp6-button.bp6-minimal { color: red; }\n' +
                '.bp6-segmented-control > .bp6-button:not(.bp6-minimal) { color: red; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.xh-segmented-control__options > .xh-segmented-control__option:not(.xh-segmented-control__option--selected) { color: red; }\n' +
                '.xh-segmented-control__options > .xh-segmented-control__option.xh-segmented-control__option--selected { color: red; }\n'
        );
    });

    it('turns a segmented control option into xh-segmented-control__option under any combinator', () => {
        const {read} = run({
            'src/app.scss':
                '.x .bp6-segmented-control .bp6-button.bp6-disabled { color: red; }\n' +
                '.bp6-segmented-control .y .bp6-button, .bp6-button { color: red; }\n',
            'src/Panel.ts': "el.querySelector('.bp6-segmented-control .bp6-button');\n"
        });
        expect(read('src/app.scss')).toBe(
            '.x .xh-segmented-control__options .xh-segmented-control__option.xh-segmented-control__option--disabled { color: red; }\n' +
                '.xh-segmented-control__options .y .xh-segmented-control__option, .xh-button { color: red; }\n'
        );
        expect(read('src/Panel.ts')).toBe(
            "el.querySelector('.xh-segmented-control__options .xh-segmented-control__option');\n"
        );
    });

    it("takes Hoist's own segmented control class as the control", () => {
        const {read, output} = run({
            'src/app.scss':
                '.xh-segmented-control .bp6-button.bp6-minimal { color: red; }\n' +
                '.xh-segmented-control--fill .bp6-button { color: red; }\n' +
                '.xh-segmented-control {\n' +
                '    .bp6-button { color: red; }\n' +
                '}\n'
        });
        expect(read('src/app.scss')).toBe(
            '.xh-segmented-control .xh-segmented-control__option:not(.xh-segmented-control__option--selected) { color: red; }\n' +
                '.xh-segmented-control--fill .xh-segmented-control__option { color: red; }\n' +
                '.xh-segmented-control {\n' +
                '    .bp6-button { color: red; }\n' +
                '}\n'
        );
        expect(output).toContain('app.scss:4  `bp6-button` inside a segmented control block');
    });

    it('reports a button renamed under a class the app named for a segmented control', () => {
        const {read, output} = run({
            'src/app.scss':
                '.my-segmented .bp6-button { color: red; }\n' +
                '.MySegmentedToggle {\n' +
                '    .bp6-button.bp6-minimal { color: red; }\n' +
                '}\n' +
                '.my-toolbar .bp6-button { color: red; }\n',
            'src/Panel.ts': "el.querySelector('.my-segmented .bp6-button');\n"
        });
        expect(read('src/app.scss')).toBe(
            '.my-segmented .xh-button { color: red; }\n' +
                '.MySegmentedToggle {\n' +
                '    .xh-button.xh-button--minimal { color: red; }\n' +
                '}\n' +
                '.my-toolbar .xh-button { color: red; }\n'
        );
        expect(read('src/Panel.ts')).toBe("el.querySelector('.my-segmented .xh-button');\n");
        expect(output).toContain('app.scss:1  `bp6-button` became `xh-button` under a class named');
        expect(output).toContain('app.scss:3  `bp6-button` became `xh-button` under a class named');
        expect(output).toContain('Panel.ts:1  `bp6-button` became `xh-button` under a class named');
        expect(output).not.toContain('app.scss:5');
    });

    it('reports a button nested in a segmented control block, and leaves it as written', () => {
        const files = {
            'src/app.scss':
                '.bp6-segmented-control {\n' +
                '    .bp6-button.bp6-intent-primary { color: red; }\n' +
                '}\n' +
                '.bp6-button { color: red; }\n' +
                '.bp6-segmented-control { .bp6-button { color: red; } }\n'
        };
        const {output, read} = run(files);
        expect(read('src/app.scss')).toBe(
            '.xh-segmented-control__options {\n' +
                '    .bp6-button.bp6-intent-primary { color: red; }\n' +
                '}\n' +
                '.xh-button { color: red; }\n' +
                '.bp6-segmented-control { .bp6-button { color: red; } }\n'
        );
        expect(output).toContain('app.scss:2  `bp6-button` inside a segmented control block');
        expect(output).toContain('app.scss:5  `bp6-button` inside a segmented control block');
        expect(output).not.toContain('app.scss:4');
    });

    it('finds a segmented control block anywhere in a selector list, and skips comment braces', () => {
        const {output, read} = run({
            'src/app.scss':
                '.bp6-segmented-control, .my-toggle {\n' +
                '    .bp6-button.bp6-minimal { color: red; }\n' +
                '}\n' +
                '// An unclosed { in a comment\n' +
                '.bp6-button { color: red; }\n'
        });
        expect(read('src/app.scss')).toContain('    .bp6-button.bp6-minimal { color: red; }\n');
        expect(read('src/app.scss')).toContain('\n.xh-button { color: red; }\n');
        expect(output).toContain('app.scss:2  `bp6-button` inside a segmented control block');
        expect(output).not.toContain('app.scss:5');
    });

    it('reports a bp6 class it could not reach in a nested string', () => {
        const files = {'src/Panel.ts': "const c = `${x ? 'bp6-button' : ''} y`;\n"};
        const {output, read} = run(files);
        expect(read('src/Panel.ts')).toBe(files['src/Panel.ts']);
        expect(output).toContain('`bp6-button` was not rewritten here - its Hoist name is `xh-button`');
    });

    it('renames bp6-overlay-scroll-container to the dialog overlay', () => {
        const {read} = run({'src/app.scss': '.bp6-overlay-scroll-container { color: red; }\n'});
        expect(read('src/app.scss')).toBe('.xh-dialog__overlay { color: red; }\n');
    });

    it('renames the Blueprint drawer and its header, and reports its body', () => {
        const {read, output} = run({
            'src/app.scss': '.bp6-drawer .bp6-drawer-header { color: red; }\n.bp6-drawer-body { padding: 0; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.xh-drawer .xh-drawer__header { color: red; }\n.bp6-drawer-body { padding: 0; }\n'
        );
        expect(output).toContain('`bp6-drawer-body` has no Hoist equivalent');
    });

    it('reports bp6-overlay with its Hoist names', () => {
        const {output} = run({'src/app.scss': '.bp6-overlay { color: red; }\n'});
        expect(output).toContain(
            '`bp6-overlay` has more than one Hoist name: `xh-dialog__overlay` on a Dialog, `xh-drawer__overlay` on a Drawer'
        );
    });

    it('renames component classes in TypeScript class strings', () => {
        const {read} = run({
            'src/Panel.ts': "const a = 'bp6-button my-class';\nconst b = `bp6-tab ${extra}`;\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "const a = 'xh-button my-class';\nconst b = `xh-tab-list__tab ${extra}`;\n"
        );
    });

    it('renames a heading after a dialog, drawer or menu header in its selector', () => {
        const {read, output} = run({
            'src/app.scss':
                '.bp6-dialog-header .bp6-heading { color: red; }\n' +
                '.xh-drawer__header > h4.bp6-heading, .bp6-menu-header .bp6-heading { color: red; }\n' +
                '.bp6-dialog-header .bp6-menu-header .bp6-heading { color: red; }\n',
            'src/Panel.ts': "el.querySelector('.bp6-dialog-header .bp6-heading');\n"
        });
        expect(read('src/app.scss')).toBe(
            '.xh-dialog__header .xh-dialog__title { color: red; }\n' +
                '.xh-drawer__header > h4.xh-drawer__title, .xh-menu-header .xh-menu-header__title { color: red; }\n' +
                '.xh-dialog__header .xh-menu-header .xh-menu-header__title { color: red; }\n'
        );
        expect(read('src/Panel.ts')).toBe("el.querySelector('.xh-dialog__header .xh-dialog__title');\n");
        expect(output).not.toContain('bp6-heading');
    });

    it('renames a heading nested in a header block, and reports one outside a header', () => {
        const {read, output} = run({
            'src/app.scss':
                '.my-dialog .bp6-dialog-header {\n' +
                '    .bp6-heading { color: red; }\n' +
                '    .bp6-menu-header { .bp6-heading { color: red; } }\n' +
                '}\n' +
                '.x .bp6-heading { color: red; }\n'
        });
        expect(read('src/app.scss')).toBe(
            '.my-dialog .xh-dialog__header {\n' +
                '    .xh-dialog__title { color: red; }\n' +
                '    .xh-menu-header { .xh-menu-header__title { color: red; } }\n' +
                '}\n' +
                '.x .bp6-heading { color: red; }\n'
        );
        expect(output).toContain('app.scss:5  `bp6-heading` has more than one Hoist name');
        expect(output).not.toContain('app.scss:2');
    });

    it('reports what it cannot rename, and leaves it as written', () => {
        const files = {
            'src/app.scss':
                '.y { &.bp6-active { color: red; } }\n' +
                '.bp6-input { color: var(--bp-palette-white); }\n' +
                '.bp6-code { color: red; }\n'
        };
        const {output, read} = run(files);
        expect(read('src/app.scss')).toBe(files['src/app.scss']);
        expect(output).toContain('`bp6-active` is a generic modifier');
        expect(output).toContain('`bp6-input` has more than one Hoist name');
        expect(output).toContain('`bp6-code` has no Hoist equivalent');
        expect(output).toContain('reads a Blueprint custom property');
    });

    it('reports markdown mentions without rewriting them', () => {
        const files = {'src/README.md': 'Style `.bp6-button` here.\n'};
        const {output, read} = run(files);
        expect(read('src/README.md')).toBe(files['src/README.md']);
        expect(output).toContain('README.md:1');
    });

    it('renames a popover target rule and reports it for a layout recheck', () => {
        const {output, read} = run({
            'src/app.scss': '.my-field .bp6-popover-target { display: block; }\n',
            'src/Panel.ts': "el.querySelector('.bp6-popover-target');\n"
        });
        expect(read('src/app.scss')).toBe('.my-field .xh-popover__target-wrapper { display: block; }\n');
        expect(output).toContain('app.scss:1  `bp6-popover-target` becomes `xh-popover__target-wrapper`');
        expect(output).not.toContain('Panel.ts:1');
    });

    it('writes nothing in a dry run', () => {
        const files = {'src/app.scss': '.bp6-button { color: red; }\n'};
        const {output, read} = run(files, '--dry');
        expect(read('src/app.scss')).toBe(files['src/app.scss']);
        expect(output).toContain('Would rewrite 1 line(s) in 1 file(s).');
        expect(output).toContain('  src/app.scss (1 line(s))');
    });

    it('prints usage with --help', () => {
        const {output} = run({}, '--help');
        expect(output).toContain('Usage:');
    });

    it('rejects an unknown option or a missing path without a stack trace', () => {
        dir = mkdtempSync(join(tmpdir(), 'codemod-args-'));
        for (const args of [['--bogus'], ['nope'], ['--exclude']]) {
            const {status, stderr} = spawnSync('node', [CODEMOD, ...args], {cwd: dir, encoding: 'utf8'});
            expect(status).toBe(1);
            expect(stderr).toContain('Usage:');
            expect(stderr).not.toContain('    at ');
        }
    });
});
