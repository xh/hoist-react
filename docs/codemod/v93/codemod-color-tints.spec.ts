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

const CODEMOD = join(__dirname, 'codemod-color-tints.mjs');

/**
 * The v93 color tint codemod. It runs as a script, so each case writes files to a temp folder,
 * runs the codemod over it, and checks the rewritten files and the printed report.
 */
describe('codemod-color-tints v93', () => {
    let dir: string;

    afterEach(() => rmSync(dir, {recursive: true, force: true}));

    function run(files: Record<string, string>, ...args: string[]) {
        dir = mkdtempSync(join(tmpdir(), 'codemod-color-tints-v93-'));
        for (const [name, text] of Object.entries(files)) {
            mkdirSync(join(dir, dirname(name)), {recursive: true});
            writeFileSync(join(dir, name), text);
        }
        const output = execFileSync('node', [CODEMOD, ...args, 'src'], {cwd: dir, encoding: 'utf8'});
        return {output, read: (name: string) => readFileSync(join(dir, name), 'utf8')};
    }

    it('renames the tints and their alphas in stylesheets and code', () => {
        const {read} = run({
            'src/app.scss':
                'body.xh-app {\n  --xh-intent-a1: 0.2;\n  --xh-intent-a2: 0.4;\n}\n' +
                '.x { background: var(--xh-intent-primary-trans1); }\n' +
                '.y { background: var(--xh-intent-neutral-trans2, var(--xh-intent-danger-trans1)); }\n',
            'src/Theme.ts': "const v = 'var(--xh-intent-success-trans2)';\n"
        });

        expect(read('src/app.scss')).toBe(
            'body.xh-app {\n  --xh-tint-alpha: 0.2;\n  --xh-tint-strong-alpha: 0.4;\n}\n' +
                '.x { background: var(--xh-intent-primary-tint); }\n' +
                '.y { background: var(--xh-intent-neutral-tint-strong, var(--xh-intent-danger-tint)); }\n'
        );
        expect(read('src/Theme.ts')).toBe("const v = 'var(--xh-intent-success-tint-strong)';\n");
    });

    it('renames a tint whose intent is interpolated', () => {
        const {read} = run({
            'src/app.scss': '@each $i in (primary, danger) {\n  .x-#{$i} { color: var(--xh-intent-#{$i}-trans1); }\n}\n'
        });

        expect(read('src/app.scss')).toBe(
            '@each $i in (primary, danger) {\n  .x-#{$i} { color: var(--xh-intent-#{$i}-tint); }\n}\n'
        );
    });

    it('renames a tint whose intent is interpolated in a template literal', () => {
        const {read} = run({
            'src/Tint.ts':
                'const a = `var(--xh-intent-${intent}-trans1)`,\n' +
                '    b = `var(--xh-${isUp ? "green" : "red"}-trans2)`;\n'
        });

        expect(read('src/Tint.ts')).toBe(
            'const a = `var(--xh-intent-${intent}-tint)`,\n' +
                '    b = `var(--xh-${isUp ? "green" : "red"}-tint-strong)`;\n'
        );
    });

    it('leaves names that only look alike', () => {
        const scss =
            '.x {\n  --app-rates-trans1: red;\n  --xh-intent-primary-trans10: red;\n' +
            '  --xh-intent-a10: 1;\n  --xh-neutral-tint: 0.02;\n}\n';
        const {read} = run({'src/app.scss': scss});

        expect(read('src/app.scss')).toBe(scss);
    });

    it('reports Markdown without rewriting it', () => {
        const md = 'Use `--xh-intent-primary-trans1` for a light fill.\n',
            {read, output} = run({'src/README.md': md});

        expect(read('src/README.md')).toBe(md);
        expect(output).toContain('src/README.md:1  names --xh-intent-primary-trans1');
    });

    it('reports without writing with --dry', () => {
        const scss = '.x { background: var(--xh-intent-primary-trans1); }\n',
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
