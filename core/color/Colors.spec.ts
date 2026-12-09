/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Colors} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {afterEach, describe, expect, it, vi} from 'vitest';

/**
 * A color name is data - stored in a spec or a saved row style - so the registry must resolve every
 * kind of name to the family vars that `vars.scss` and app SCSS write, derive a family from a raw
 * CSS color, report bad names, and keep a name conflict from replacing a color by accident.
 */
describe('Colors', () => {
    afterEach(() => vi.restoreAllMocks());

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
            vi.unstubAllGlobals();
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
            const css = document.getElementById('xh-color-vars').textContent;
            expect(css).toContain('--xh-app-color-client: #c8102e;');
            expect(css).toContain(
                '--xh-app-color-client-text-color: oklch(from var(--xh-app-color-client) var(--xh-text-lightness) c h);'
            );
            expect(css).toMatch(/body\.xh-dark \{[^}]*--xh-app-color-client: #ff5a6e;/);
        });

        it('keeps an existing color and warns, unless told to replace it', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Colors.register({name: 'teal', cssVar: '--app-teal'});
            expect(Colors.resolve('teal')).toBe('var(--xh-teal)');
            expect(warn).toHaveBeenCalledOnce();

            Colors.register({name: 'teal', cssVar: '--app-teal'}, {replace: true});
            expect(Colors.resolve('teal')).toBe('var(--app-teal)');
            Colors.register({name: 'teal', cssVar: '--xh-teal'}, {replace: true});
        });

        it('updates an app color registered again without a warning, as on hot reload', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Colors.register({name: 'desk', color: '#123456'});
            Colors.register({name: 'desk', color: '#654321'});
            expect(warn).not.toHaveBeenCalled();
            expect(document.getElementById('xh-color-vars').textContent).toContain(
                '--xh-app-color-desk: #654321;'
            );
        });

        it('requires a name and exactly one of cssVar or color', () => {
            expect(() => Colors.register({name: '', cssVar: '--a'})).toThrow(/name/);
            expect(() => Colors.register({name: 'a'})).toThrow(/cssVar.*color/);
            expect(() => Colors.register({name: 'a', cssVar: '--a', color: 'red'})).toThrow(
                /cssVar.*color/
            );
            expect(() => Colors.register({name: 'a', cssVar: 'app-a'})).toThrow(/--/);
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
});
