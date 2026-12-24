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

const CODEMOD = join(__dirname, 'codemod-css-vars.mjs');

/**
 * The v92 input box CSS variable codemod. It runs as a script, so each case writes files to a temp
 * folder, runs the codemod over it, and checks the rewritten files and the printed report.
 */
describe('codemod-css-vars v92', () => {
    let dir: string;

    afterEach(() => rmSync(dir, {recursive: true, force: true}));

    function run(files: Record<string, string>, ...args: string[]) {
        dir = mkdtempSync(join(tmpdir(), 'codemod-css-vars-v92-'));
        for (const [name, text] of Object.entries(files)) {
            mkdirSync(join(dir, dirname(name)), {recursive: true});
            writeFileSync(join(dir, name), text);
        }
        const output = execFileSync('node', [CODEMOD, ...args, 'src'], {cwd: dir, encoding: 'utf8'});
        return {output, read: (name: string) => readFileSync(join(dir, name), 'utf8')};
    }

    it('renames the input box vars in stylesheets and code', () => {
        const {read} = run({
            'src/app.scss':
                'body.xh-app {\n  --xh-form-field-focused-border-color: red;\n' +
                '  --xh-form-field-invalid-border-width: 2px;\n}\n' +
                '.x { box-shadow: var(--xh-form-field-warning-box-shadow); }\n' +
                '.y { border: var(--xh-form-field-info-border); }\n',
            'src/Theme.ts': "const v = '--xh-form-field-box-shadow';\n"
        });

        expect(read('src/app.scss')).toBe(
            'body.xh-app {\n  --xh-input-focused-border-color: red;\n' +
                '  --xh-input-invalid-border-width: 2px;\n}\n' +
                '.x { box-shadow: var(--xh-input-warning-box-shadow); }\n' +
                '.y { border: var(--xh-input-info-border); }\n'
        );
        expect(read('src/Theme.ts')).toBe("const v = '--xh-input-box-shadow';\n");
    });

    it('leaves the FormField label, message and text color vars alone', () => {
        const scss =
            'body.xh-app {\n  --xh-form-field-invalid-text-color: red;\n' +
            '  --xh-form-field-label-font-size: 12px;\n  --xh-form-field-margin: 0;\n}\n';
        const {read} = run({'src/app.scss': scss});

        expect(read('src/app.scss')).toBe(scss);
    });

    it('merges top and bottom edge colors set to the same value into one declaration', () => {
        const {read, output} = run({
            'src/app.scss':
                'body.xh-app {\n  --xh-form-field-box-shadow-color-top: #ccc;\n' +
                '  --xh-form-field-box-shadow-color-bottom: #ccc;\n' +
                '  &.xh-dark {\n    --xh-form-field-box-shadow-color-top: #333;\n' +
                '    --xh-form-field-box-shadow-color-bottom: #333;\n  }\n}\n'
        });

        expect(read('src/app.scss')).toBe(
            'body.xh-app {\n  --xh-input-border-color: #ccc;\n' +
                '  &.xh-dark {\n    --xh-input-border-color: #333;\n  }\n}\n'
        );
        expect(output).not.toContain('review by hand');
    });

    it('reports top and bottom edge colors set to different values', () => {
        const {read, output} = run({
            'src/app.scss':
                'body.xh-app {\n  --xh-form-field-box-shadow-color-top: #ccc;\n' +
                '  --xh-form-field-box-shadow-color-bottom: #999;\n}\n'
        });

        expect(read('src/app.scss')).toBe(
            'body.xh-app {\n  --xh-input-border-color: #ccc;\n  --xh-input-border-color: #999;\n}\n'
        );
        expect(output).toMatch(/app\.scss:3 {2}sets --xh-input-border-color twice in one rule/);
    });

    it('reports interpolated names and Markdown without rewriting them', () => {
        const scss = '@each $s in (invalid, warning) {\n  .x-#{$s} { box-shadow: var(--xh-form-field-#{$s}-box-shadow); }\n}\n',
            md = 'Set `--xh-form-field-invalid-border-color` to recolor the edge.\n',
            {read, output} = run({'src/app.scss': scss, 'src/README.md': md});

        expect(read('src/app.scss')).toBe(scss);
        expect(read('src/README.md')).toBe(md);
        expect(output).toContain('src/app.scss:2  builds a `--xh-form-field-*` name with interpolation');
        expect(output).toContain('src/README.md:1  names --xh-form-field-invalid-border-color');
    });

    it('reports a name interpolated in a template literal without rewriting it', () => {
        const ts = 'const shadow = `var(--xh-form-field-${state}-box-shadow)`;\n',
            {read, output} = run({'src/Field.ts': ts});

        expect(read('src/Field.ts')).toBe(ts);
        expect(output).toContain('src/Field.ts:1  builds a `--xh-form-field-*` name with interpolation');
    });

    it('reports without writing with --dry', () => {
        const scss = '.x { box-shadow: var(--xh-form-field-box-shadow); }\n',
            {read, output} = run({'src/app.scss': scss}, '--dry');

        expect(read('src/app.scss')).toBe(scss);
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
