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

const CODEMOD = join(__dirname, 'codemod-imports.mjs');

/**
 * The v92 import codemod. It runs as a script, so each case writes files to a temp folder, runs
 * the codemod over it, and checks the rewritten files and the printed report.
 */
describe('codemod-imports', () => {
    let dir: string;

    afterEach(() => rmSync(dir, {recursive: true, force: true}));

    function run(files: Record<string, string>, ...args: string[]) {
        dir = mkdtempSync(join(tmpdir(), 'codemod-imports-'));
        for (const [name, text] of Object.entries(files)) {
            mkdirSync(join(dir, dirname(name)), {recursive: true});
            writeFileSync(join(dir, name), text);
        }
        const output = execFileSync('node', [CODEMOD, ...args, 'src'], {cwd: dir, encoding: 'utf8'});
        return {output, read: (name: string) => readFileSync(join(dir, name), 'utf8')};
    }

    it('moves an import whose names all moved', () => {
        const {read, output} = run({
            'src/Panel.ts':
                "import {button, refreshButton} from '@xh/hoist/desktop/cmp/button';\n" +
                "import {select, textInput} from '@xh/hoist/mobile/cmp/input';\n" +
                "import {popover} from '@xh/hoist/mobile/cmp/popover';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {button, refreshButton} from '@xh/hoist/cmp/button';\n" +
                "import {select, textInput} from '@xh/hoist/cmp/input';\n" +
                "import {popover} from '@xh/hoist/cmp/popover';\n"
        );
        expect(output).toContain('Moved 5 name(s) in 1 file(s).');
        expect(output).not.toContain('to review by hand');
    });

    it('splits an import that names moved and unmoved names', () => {
        const {read} = run({
            'src/Panel.ts':
                "import {button, colChooserButton, refreshButton} from '@xh/hoist/desktop/cmp/button';\n" +
                "import {dateInput, select, textInput} from '@xh/hoist/desktop/cmp/input';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {button, refreshButton} from '@xh/hoist/cmp/button';\n" +
                "import {colChooserButton} from '@xh/hoist/desktop/cmp/button';\n" +
                "import {select, textInput} from '@xh/hoist/cmp/input';\n" +
                "import {dateInput} from '@xh/hoist/desktop/cmp/input';\n"
        );
    });

    it('gathers names from several old packages in one import, in alphabetical order', () => {
        const {read} = run({
            'src/Panel.ts':
                "import {refreshButton, button} from '@xh/hoist/desktop/cmp/button';\n" +
                "import {menuButton} from '@xh/hoist/desktop/cmp/menu';\n" +
                'const x = 1;\n'
        });
        expect(read('src/Panel.ts')).toBe(
            "import {button, menuButton, refreshButton} from '@xh/hoist/cmp/button';\n" +
                'const x = 1;\n'
        );
    });

    it('adds a moved name to an import the file already has', () => {
        const {read} = run({
            'src/Panel.ts':
                "import {splitButton} from '@xh/hoist/cmp/button';\n" +
                "import {button, exportButton} from '@xh/hoist/desktop/cmp/button';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {button, splitButton} from '@xh/hoist/cmp/button';\n" +
                "import {exportButton} from '@xh/hoist/desktop/cmp/button';\n"
        );
    });

    it('keeps type imports, inline type names and aliases as written', () => {
        const {read} = run({
            'src/Panel.ts':
                "import type {ButtonProps} from '@xh/hoist/desktop/cmp/button';\n" +
                "import {button as hoistButton, type MenuButtonProps} from '@xh/hoist/desktop/cmp/button';\n" +
                "export {textInput} from '@xh/hoist/desktop/cmp/input';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import type {ButtonProps} from '@xh/hoist/cmp/button';\n" +
                "import {button as hoistButton} from '@xh/hoist/cmp/button';\n" +
                "import {type MenuButtonProps} from '@xh/hoist/desktop/cmp/button';\n" +
                "export {textInput} from '@xh/hoist/cmp/input';\n"
        );
    });

    it('reads a multi-line import, and wraps a new one past 100 columns', () => {
        const {read} = run({
            'src/Panel.ts':
                'import {\n' +
                '    button,\n' +
                '    colChooserButton,\n' +
                '    expandToLevelButton,\n' +
                '    exportButton,\n' +
                '    feedbackButton,\n' +
                '    logoutButton,\n' +
                '    optionsButton,\n' +
                '    refreshButton,\n' +
                '    restoreDefaultsButton,\n' +
                '    themeToggleButton\n' +
                "} from '@xh/hoist/desktop/cmp/button';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            'import {\n' +
                '    button,\n' +
                '    feedbackButton,\n' +
                '    logoutButton,\n' +
                '    optionsButton,\n' +
                '    refreshButton,\n' +
                '    restoreDefaultsButton,\n' +
                '    themeToggleButton\n' +
                "} from '@xh/hoist/cmp/button';\n" +
                "import {colChooserButton, expandToLevelButton, exportButton} from '@xh/hoist/desktop/cmp/button';\n"
        );
    });

    it('moves the Blueprint names with a Hoist component of the same name, and reports the rest', () => {
        const {read, output} = run({
            'src/Panel.ts':
                "import {dialog, menuItem, popover, showContextMenu, tooltip, useHotkeys} from '@xh/hoist/kit/blueprint';\n" +
                "import {callout} from '@xh/hoist/kit/blueprint/Wrappers';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {dialog} from '@xh/hoist/cmp/dialog';\n" +
                "import {popover} from '@xh/hoist/cmp/popover';\n" +
                "import {showContextMenu} from '@xh/hoist/desktop/cmp/contextmenu';\n" +
                "import {tooltip} from '@xh/hoist/cmp/tooltip';\n" +
                "import {useHotkeys} from '@xh/hoist/desktop/hooks';\n" +
                "import {menuItem} from '@xh/hoist/kit/blueprint';\n" +
                "import {callout} from '@xh/hoist/cmp/callout';\n"
        );
        expect(output).toContain(
            'Panel.ts:6  `@xh/hoist/kit/blueprint` is gone. Replace `menuItem` - see the Step 2 table'
        );
    });

    it('moves dialog imports from the desktop package to cmp/dialog', () => {
        const {read, output} = run({
            'src/Panel.ts':
                "import {dialog, dialogBody, type DialogProps} from '@xh/hoist/desktop/cmp/dialog';\n" +
                "import {overlay} from '@xh/hoist/desktop/cmp/dialog/Overlay';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {dialog, dialogBody, type DialogProps} from '@xh/hoist/cmp/dialog';\n" +
                "import {overlay} from '@xh/hoist/desktop/cmp/dialog/Overlay';\n"
        );
        expect(output).toContain('Moved 3 name(s) in 1 file(s).');
        expect(output).toContain(
            'Panel.ts:2  `@xh/hoist/desktop/cmp/dialog` is gone, and nothing replaces `overlay`'
        );
    });

    it('reports the Blueprint dialog footer parts, which Hoist does not keep', () => {
        const {read, output} = run({
            'src/Panel.ts': "import {dialogBody, dialogFooter, dialogFooterActions} from '@xh/hoist/kit/blueprint';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            "import {dialogBody} from '@xh/hoist/cmp/dialog';\n" +
                "import {dialogFooter, dialogFooterActions} from '@xh/hoist/kit/blueprint';\n"
        );
        expect(output).toContain(
            '`@xh/hoist/kit/blueprint` is gone. Replace `dialogFooter`, `dialogFooterActions` - see the Step 2 table'
        );
    });

    it('reports mobile dialog imports as removed', () => {
        const files = {'src/Panel.ts': "import {dialog, type DialogProps} from '@xh/hoist/mobile/cmp/dialog';\n"};
        const {read, output} = run(files);
        expect(read('src/Panel.ts')).toBe(files['src/Panel.ts']);
        expect(output).toContain(
            'Panel.ts:1  `@xh/hoist/mobile/cmp/dialog` is gone. Replace `dialog`, `DialogProps` - ' +
                'use the ones in `@xh/hoist/cmp/dialog`, which take other props'
        );
    });

    it('moves showContextMenu from the internal path to the public package', () => {
        const {read, output} = run({
            'src/Panel.ts':
                "import {contextMenu} from '@xh/hoist/desktop/cmp/contextmenu';\n" +
                "import {\n" +
                '    type ContextMenuOffset,\n' +
                '    showContextMenu\n' +
                "} from '@xh/hoist/desktop/cmp/contextmenu/impl/ShowContextMenu';\n"
        });
        expect(read('src/Panel.ts')).toBe(
            'import {\n' +
                '    contextMenu,\n' +
                '    type ContextMenuOffset,\n' +
                '    showContextMenu\n' +
                "} from '@xh/hoist/desktop/cmp/contextmenu';\n"
        );
        expect(output).toContain('Moved 2 name(s) in 1 file(s).');
        expect(output).not.toContain('to review by hand');
    });

    it('reports what it cannot move, and leaves it as written', () => {
        const files = {
            'src/Panel.ts':
                "import {Classes} from '@blueprintjs/core';\n" +
                "import * as buttons from '@xh/hoist/desktop/cmp/button';\n" +
                "import {Button} from '@xh/hoist/desktop/cmp/button/Button';\n" +
                "const bp = await import('@xh/hoist/kit/blueprint');\n" +
                "import {menu, swallowContextMenu} from '@xh/hoist/desktop/cmp/menu';\n" +
                'import {\n' +
                '    button, // the main one\n' +
                "} from '@xh/hoist/desktop/cmp/button';\n"
        };
        const {read, output} = run(files);
        expect(read('src/Panel.ts')).toBe(files['src/Panel.ts']);
        expect(output).toContain('Moved 0 name(s) in 0 file(s).');
        expect(output).toContain('Panel.ts:1  imports from Blueprint');
        expect(output).toContain('Panel.ts:2  imports `@xh/hoist/desktop/cmp/button` in a form');
        expect(output).toContain('Panel.ts:3  imports from a path below `@xh/hoist/desktop/cmp/button`');
        expect(output).toContain('Panel.ts:4  names `@xh/hoist/kit/blueprint`, which is gone');
        expect(output).toContain('Panel.ts:5  `@xh/hoist/desktop/cmp/menu` no longer exports `swallowContextMenu`');
        expect(output).toContain('Panel.ts:6  has a comment inside its braces');
    });

    it('leaves a file with no old import untouched', () => {
        const files = {
            'src/Panel.ts':
                "import {button} from '@xh/hoist/cmp/button';\n" +
                "import {dateInput} from '@xh/hoist/desktop/cmp/input';\n" +
                "import {grid} from '@xh/hoist/cmp/grid';\n"
        };
        const {read, output} = run(files);
        expect(read('src/Panel.ts')).toBe(files['src/Panel.ts']);
        expect(output).not.toContain('to review by hand');
    });

    it('writes nothing in a dry run', () => {
        const files = {'src/Panel.ts': "import {button} from '@xh/hoist/desktop/cmp/button';\n"};
        const {read, output} = run(files, '--dry');
        expect(read('src/Panel.ts')).toBe(files['src/Panel.ts']);
        expect(output).toContain('Would move 1 name(s) in 1 file(s).');
        expect(output).toContain('src/Panel.ts (1 name(s))');
    });

    it('prints usage with --help', () => {
        dir = mkdtempSync(join(tmpdir(), 'codemod-imports-'));
        expect(execFileSync('node', [CODEMOD, '--help'], {cwd: dir, encoding: 'utf8'})).toContain('Usage:');
    });

    it('rejects an unknown option or a missing path without a stack trace', () => {
        dir = mkdtempSync(join(tmpdir(), 'codemod-imports-'));
        for (const arg of ['--nope', 'no-such-folder']) {
            const res = spawnSync('node', [CODEMOD, arg], {cwd: dir, encoding: 'utf8'});
            expect(res.status).toBe(1);
            expect(res.stderr).toContain('Usage:');
            expect(res.stderr).not.toContain('    at ');
        }
    });
});
