/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Colors} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {keys, mapKeys, pickBy} from 'lodash';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {afterEach, beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * A color name is data - stored in a spec or a saved row style - so the registry must resolve every
 * kind of name to the family vars that `vars.scss` and app SCSS write, derive a family from a raw
 * CSS color, report bad names, and keep a name conflict from replacing a color by accident.
 */
describe('Colors', () => {
    beforeAll(() => Colors.register({name: 'rates', cssVar: '--app-rates'}));
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    const styleText = () => document.getElementById('xh-color-vars').textContent;

    describe('resolve', () => {
        it('maps a named color to its family vars', () => {
            expect(Colors.resolve('teal')).toBe('var(--xh-teal)');
            expect(Colors.resolve('teal', 'textColor')).toBe('var(--xh-teal-text-color)');
            expect(Colors.resolve('purple', 'mutedTextColor')).toBe(
                'var(--xh-purple-muted-text-color)'
            );
        });

        it('maps an intent name to the intent family', () => {
            expect(Colors.resolve('warning', 'textColor')).toBe(
                'var(--xh-intent-warning-text-color)'
            );
            expect(Colors.resolve('primary', 'labelColor')).toBe(
                'var(--xh-intent-primary-label-color)'
            );
        });

        it('derives a family from a CSS color that is not a registered name', () => {
            expect(Colors.resolve('#0a8f8a')).toBe('#0a8f8a');
            expect(Colors.resolve('#0a8f8a', 'textColor')).toBe(
                'oklch(from #0a8f8a var(--xh-text-lightness) c h)'
            );
            expect(Colors.resolve('#0a8f8a', 'trans1')).toBe(
                'rgb(from #0a8f8a r g b / var(--xh-intent-a1))'
            );
        });

        it('returns null for a name that is neither registered nor a CSS color, and warns once', () => {
            vi.stubGlobal('CSS', {supports: () => false});
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            expect(Colors.resolve('purpel')).toBeNull();
            expect(Colors.resolve('purpel', 'textColor')).toBeNull();
            expect(warn).toHaveBeenCalledOnce();
            expect(warn.mock.calls[0].join(' ')).toContain("'purpel'");
        });

        it('returns null for no color', () => {
            expect(Colors.resolve(null)).toBeNull();
        });
    });

    describe('register', () => {
        it('maps a color defined in app SCSS by its var', () => {
            Colors.register({name: 'rates', cssVar: '--app-rates'});

            expect(Colors.names).toContain('rates');
            expect(Colors.resolve('rates')).toBe('var(--app-rates)');
            expect(Colors.resolve('rates', 'mutedTextColor')).toBe(
                'var(--app-rates-muted-text-color)'
            );
        });

        it('writes the family of a color set at runtime, with its dark base', () => {
            Colors.register({name: 'client', color: '#c8102e', darkColor: '#ff5a6e'});

            expect(Colors.resolve('client', 'textColor')).toBe(
                'var(--xh-app-color-client-text-color)'
            );
            const css = styleText();
            expect(css).toContain('--xh-app-color-client: #c8102e;');
            expect(css).toContain(
                '--xh-app-color-client-text-color: oklch(from var(--xh-app-color-client) var(--xh-text-lightness) c h);'
            );
            expect(css).toMatch(/html body\.xh-dark \{[^}]*--xh-app-color-client: #ff5a6e;/);
        });

        it('keeps an existing color and warns, unless told to replace it', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            onTestFinished(() =>
                Colors.register({name: 'teal', cssVar: '--xh-teal'}, {replace: true})
            );

            Colors.register({name: 'teal', cssVar: '--app-teal'});
            expect(warn).toHaveBeenCalledOnce();
            expect(styleText()).not.toContain('--xh-teal:');

            Colors.register({name: 'teal', cssVar: '--app-teal'}, {replace: true});
            expect(Colors.resolve('teal')).toBe('var(--xh-teal)');
            expect(styleText()).toContain('--xh-teal-text-color: var(--app-teal-text-color);');
        });

        it('replaces a built-in color in its own var, so its SCSS readers follow', () => {
            onTestFinished(() =>
                Colors.register({name: 'primary', cssVar: '--xh-intent-primary'}, {replace: true})
            );

            Colors.register({name: 'primary', color: '#123456'}, {replace: true});
            expect(Colors.resolve('primary')).toBe('var(--xh-intent-primary)');
            expect(styleText()).toContain('--xh-intent-primary: #123456;');
            expect(styleText()).not.toContain('--xh-intent-primary-muted:');

            Colors.register({name: 'primary', cssVar: '--xh-intent-primary'}, {replace: true});
            expect(styleText()).not.toContain('--xh-intent-primary:');
        });

        it('writes the whole family of a semantic alias replaced by a color', () => {
            onTestFinished(() =>
                Colors.register({name: 'positive', alias: 'success'}, {replace: true})
            );

            Colors.register({name: 'positive', color: '#00ff00'}, {replace: true});
            expect(styleText()).toContain('--xh-positive: #00ff00;');
            expect(styleText()).toContain('--xh-positive-muted: oklch(from var(--xh-positive)');
        });

        it('rejects a color that aliases itself', () => {
            expect(() =>
                Colors.register({name: 'positive', alias: 'positive'}, {replace: true})
            ).toThrow(/itself/);
        });

        it('updates an app color registered again without a warning, as on hot reload', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Colors.register({name: 'desk', color: '#123456'});
            Colors.register({name: 'desk', color: '#654321'});
            expect(warn).not.toHaveBeenCalled();
            expect(styleText()).toContain('--xh-app-color-desk: #654321;');
        });

        it('requires a name and exactly one of cssVar, color or alias', () => {
            expect(() => Colors.register({name: '', cssVar: '--a'})).toThrow(/name/);
            expect(() => Colors.register({name: 'a'})).toThrow(/cssVar.*color.*alias/);
            expect(() => Colors.register({name: 'a', cssVar: '--a', color: 'red'})).toThrow(
                /cssVar.*color.*alias/
            );
            expect(() => Colors.register({name: 'a', cssVar: 'app-a'})).toThrow(/--/);
            expect(() => Colors.register({name: 'a', alias: 'nope'})).toThrow(/nope/);
        });
    });

    describe('resolveColor', () => {
        it('returns null for no color or an unknown name', () => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            vi.stubGlobal('CSS', {supports: () => false});
            expect(Colors.resolveColor(null)).toBeNull();
            expect(Colors.resolveColor('purpel-ish')).toBeNull();
        });
    });

    describe('aliases', () => {
        it('resolves the semantic aliases to their own family vars', () => {
            expect(Colors.resolve('positive', 'textColor')).toBe('var(--xh-positive-text-color)');
            expect(Colors.resolve('negative', 'trans1')).toBe('var(--xh-negative-trans1)');
            expect(Colors.resolve('accent')).toBe('var(--xh-accent)');
        });

        it('remaps a semantic alias by pointing its family at another color', () => {
            Colors.register({name: 'positive', alias: 'red'}, {replace: true});

            expect(Colors.resolve('positive', 'textColor')).toBe('var(--xh-positive-text-color)');
            expect(styleText()).toContain('--xh-positive-text-color: var(--xh-red-text-color);');
            Colors.register({name: 'positive', alias: 'success'}, {replace: true});
            expect(styleText()).toContain(
                '--xh-positive-text-color: var(--xh-intent-success-text-color);'
            );
        });

        it('writes the family of a new app alias, following its target', () => {
            Colors.register({name: 'gain', alias: 'rates'});

            expect(Colors.resolve('gain', 'mutedTextColor')).toBe(
                'var(--xh-app-color-gain-muted-text-color)'
            );
            expect(styleText()).toContain(
                '--xh-app-color-gain-muted-text-color: var(--app-rates-muted-text-color);'
            );
        });
    });

    describe('list', () => {
        it('lists every color by group, semantic first, with a label', () => {
            const list = Colors.list();

            expect(list.slice(0, 4)).toEqual([
                {name: 'positive', label: 'Positive', group: 'semantic'},
                {name: 'negative', label: 'Negative', group: 'semantic'},
                {name: 'accent', label: 'Accent', group: 'semantic'},
                {name: 'primary', label: 'Primary', group: 'intent'}
            ]);
            expect(list.find(it => it.name === 'rates').group).toBe('app');
        });

        it('takes an app label and group, and narrows to groups or names', () => {
            Colors.register({name: 'fx', cssVar: '--app-fx', label: 'FX desk', group: 'desks'});

            expect(Colors.list({groups: ['desks']})).toEqual([
                {name: 'fx', label: 'FX desk', group: 'desks'}
            ]);
            expect(Colors.list({names: ['teal', 'fx']}).map(it => it.name)).toEqual(['teal', 'fx']);
            expect(Colors.list({groups: ['desks', 'semantic']})[0].name).toBe('fx');
        });
    });

    describe('group labels', () => {
        it('labels the built-in groups, and capitalizes a group with no label', () => {
            expect(
                ['semantic', 'intent', 'palette', 'app'].map(it => Colors.getGroupLabel(it))
            ).toEqual(['Values', 'Status', 'Colors', 'Other']);
            expect(Colors.getGroupLabel('desks')).toBe('Desks');
        });

        it('relabels a group for every picker', () => {
            Colors.registerGroup({name: 'app', label: 'Brand'});
            onTestFinished(() => Colors.registerGroup({name: 'app', label: 'Other'}));

            expect(Colors.getGroupLabel('app')).toBe('Brand');
            expect(() => Colors.registerGroup({name: 'app', label: ''})).toThrow(/label/);
        });
    });

    describe('validate', () => {
        it('accepts a registered name or a hex color', () => {
            expect(Colors.validate('blue')).toEqual([]);
            expect(Colors.validate('danger')).toEqual([]);
            expect(Colors.validate('#3d7ab8')).toEqual([]);
            expect(Colors.validate('#fff')).toEqual([]);
        });

        it('reports an unknown name or a non-string, prefixed with the path', () => {
            expect(Colors.validate('purpel', {path: 'columns[2].color'})).toEqual([
                'columns[2].color: must be a registered color name or a hex color'
            ]);
            expect(Colors.validate(12)).toEqual(['must be a registered color name or a hex color']);
        });
    });

    describe('getSchema', () => {
        it('lists the registered names and accepts a hex color', () => {
            const schema = Colors.getSchema();

            expect(schema.anyOf[0].enum).toEqual(Colors.names);
            expect(schema.anyOf[0].enum).toContain('pink');
            expect(new RegExp(schema.anyOf[1].pattern).test('#3d7ab8')).toBe(true);
        });
    });

    describe('getStyleVars', () => {
        it('writes every member into private vars, so nested colored text does not inherit', () => {
            const vars = colorRegistry.getStyleVars('green');

            expect(vars['--_color']).toBe('var(--xh-green)');
            expect(vars['--_color-text-color']).toBe('var(--xh-green-text-color)');
            expect(vars['--_color-label-color']).toBe('var(--xh-green-label-color)');
            expect(Object.keys(vars)).toHaveLength(9);
        });

        it('returns null for no color', () => {
            expect(colorRegistry.getStyleVars(null)).toBeNull();
        });
    });

    // The registry derives families at runtime with the same formulas as the SCSS mixins.
    describe('SCSS color mixins', () => {
        const helpers = readFileSync(join(__dirname, '../../styles/helpers.scss'), 'utf8'),
            mixin = (name: string) => helpers.split(`@mixin ${name}(`)[1].split('\n}')[0],
            RAW = '#0a8f8a',
            runtimeFamily = mapKeys(colorRegistry.getStyleVars(RAW), (_, k) =>
                k.replace('--_color', '')
            );

        it('derive every member as the registry does', () => {
            const declared = {};
            for (const [, suffix, expr] of mixin('color-family').matchAll(
                /--#\{\$name\}([a-z0-9-]*): (.+);/g
            )) {
                if (!expr.startsWith('#{$')) {
                    declared[suffix] = expr.replaceAll('var(--#{$name})', RAW);
                }
            }
            expect(declared).toEqual(pickBy(runtimeFamily, (_, suffix) => suffix !== ''));
        });

        it('alias every member the registry knows', () => {
            const list = mixin('color-alias').match(/@each \$member in \(([^)]*)\)/)[1],
                suffixes = [...list.matchAll(/'([a-z0-9-]*)'/g)].map(m => m[1]);
            expect(suffixes.sort()).toEqual(keys(runtimeFamily).sort());
        });
    });
});
