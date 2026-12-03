/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';

const CODEMOD = join(__dirname, 'codemod-text-renderers.mjs');

/**
 * The v92 text renderer codemod. It runs as a script, so each case writes files to a temp folder,
 * runs the codemod over it, and checks the rewritten files and the printed report.
 */
describe('codemod-text-renderers v92', () => {
    let dir: string;

    afterEach(() => rmSync(dir, {recursive: true, force: true}));

    function run(files: Record<string, string>, ...args: string[]) {
        dir = mkdtempSync(join(tmpdir(), 'codemod-text-renderers-v92-'));
        for (const [name, text] of Object.entries(files)) {
            mkdirSync(join(dir, dirname(name)), {recursive: true});
            writeFileSync(join(dir, name), text);
        }
        const output = execFileSync('node', [CODEMOD, ...args, 'src'], {cwd: dir, encoding: 'utf8'});
        return {output, read: (name: string) => readFileSync(join(dir, name), 'utf8')};
    }

    it('swaps renderers with safe options and updates the import', () => {
        const {read} = run({
            'src/Cols.ts':
                "import {dateRenderer, fmtNumber, numberRenderer} from '@xh/hoist/format';\n" +
                'const cols = [\n' +
                "    {field: 'pnl', renderer: numberRenderer({precision: 0, colorSpec: true})},\n" +
                "    {field: 'qty', renderer: numberRenderer()},\n" +
                "    {field: 'date', renderer: dateRenderer('MMM D')},\n" +
                "    {field: 'mv', renderer: numberRenderer({label: 'm', nullDisplay: '-'})}\n" +
                '];\n'
        });

        expect(read('src/Cols.ts')).toBe(
            "import {dateTextRenderer, fmtNumber, numberTextRenderer} from '@xh/hoist/format';\n" +
                'const cols = [\n' +
                "    {field: 'pnl', textRenderer: numberTextRenderer({precision: 0, colorSpec: true})},\n" +
                "    {field: 'qty', textRenderer: numberTextRenderer()},\n" +
                "    {field: 'date', textRenderer: dateTextRenderer('MMM D')},\n" +
                "    {field: 'mv', textRenderer: numberTextRenderer({label: 'm', nullDisplay: '-'})}\n" +
                '];\n'
        );
    });

    it('reports renderers whose options may need markup, and keeps their import', () => {
        const src =
            "import {numberRenderer} from '@xh/hoist/format';\n" +
            'const cols = [\n' +
            '    {renderer: numberRenderer({withSignGlyph: true})},\n' +
            "    {renderer: numberRenderer({colorSpec: {pos: 'up'}})},\n" +
            "    {renderer: numberRenderer({nullDisplay: span('-')})},\n" +
            '    {renderer: numberRenderer(PNL_OPTS)},\n' +
            '    {renderer: numberRenderer({...PNL_OPTS})},\n' +
            '    {renderer: numberRenderer({precision: 0})}\n' +
            '];\n';
        const {read, output} = run({'src/Cols.ts': src});

        expect(read('src/Cols.ts')).toBe(
            src
                .replace('{numberRenderer}', '{numberRenderer, numberTextRenderer}')
                .replace(
                    '{renderer: numberRenderer({precision: 0})}',
                    '{textRenderer: numberTextRenderer({precision: 0})}'
                )
        );
        expect(output).toContain('5 renderer(s) to review by hand');
        expect(output).toContain('`withSignGlyph` needs markup');
        expect(output).toContain('`colorSpec` may hold inline styles');
        expect(output).toContain('`nullDisplay` may be an element');
        expect(output).toContain('options are not an object literal');
        expect(output).toContain('options include a spread');
    });

    it('rewrites an import that names a swapped factory, and leaves other imports alone', () => {
        const {read} = run({
            'src/Cols.ts':
                "import {\n    fmtNumber,\n    fmtDate\n} from '@xh/hoist/format';\n" +
                "import {\n    millionsRenderer\n} from '@xh/hoist/format';\n" +
                'const col = {renderer: millionsRenderer({label: true})};\n'
        });

        expect(read('src/Cols.ts')).toBe(
            "import {\n    fmtNumber,\n    fmtDate\n} from '@xh/hoist/format';\n" +
                "import {millionsTextRenderer} from '@xh/hoist/format';\n" +
                'const col = {textRenderer: millionsTextRenderer({label: true})};\n'
        );
    });

    it('leaves other renderer keys, comments and --dry runs alone', () => {
        const src =
            "import {numberRenderer} from '@xh/hoist/format';\n" +
            '// renderer: numberRenderer({precision: 0})\n' +
            'const a = {valueRenderer: numberRenderer()};\n' +
            'const b = {renderer: numberRenderer()};\n';
        const {read, output} = run({'src/Cols.ts': src}, '--dry');

        expect(read('src/Cols.ts')).toBe(src);
        expect(output).toContain('Would swap 1 renderer(s) in 1 file(s)');
    });
});
