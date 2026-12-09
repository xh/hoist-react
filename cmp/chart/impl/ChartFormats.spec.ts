/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type FormatRef, Formats} from '@xh/hoist/format';
import {formatRegistry} from '@xh/hoist/format/impl/FormatRegistry';
import {afterEach, describe, expect, it} from 'vitest';
import {resolveChartFormat, validateChartFormat} from './ChartFormats';

// A format reference is plain JSON that may come from a stored or generated spec, and its output
// is drawn as HTML in axis labels and tooltips. These tests pin that a reference formats as the
// format package says, and that its options cannot carry markup.
describe('ChartFormats', () => {
    afterEach(() => formatRegistry.reset());

    describe('resolveChartFormat', () => {
        it('applies the options of a format reference', () => {
            const fmt = resolveChartFormat({name: 'number', precision: 1, prefix: '$'});
            expect(fmt(1234.56, {target: 'axis', dimension: 'y'})).toBe('$1,234.6');
        });

        it('formats a reference as Formats formats it to HTML', () => {
            const ref: FormatRef = {name: 'millions', precision: 1, label: true};
            expect(resolveChartFormat(ref)(2_500_000, {target: 'axis', dimension: 'y'})).toBe(
                Formats.format(2_500_000, ref, {output: 'html'})
            );
            expect(
                resolveChartFormat('millions')(2_500_000, {target: 'axis', dimension: 'y'})
            ).toBe('2.5');
        });

        it('applies the labelCls of a preset', () => {
            Formats.register({name: 'mm', base: 'millions', label: true, labelCls: 'units'});
            const out = resolveChartFormat({name: 'mm', precision: 0})(2_000_000, {
                target: 'axis',
                dimension: 'y'
            });
            expect(out).toContain('<span class="units"');
            expect(out).toContain('>m</span>');
        });

        it('escapes text options, so a spec cannot put markup in the chart', () => {
            const fmt = resolveChartFormat({
                name: 'number',
                precision: 0,
                prefix: '<a href="x">',
                label: '<b>'
            });
            const out = fmt(5, {target: 'tooltip', dimension: 'y'});
            expect(out).not.toContain('<a');
            expect(out).not.toContain('<b>');
            expect(out).toContain('&lt;a href=&quot;x&quot;&gt;5');
            expect(out).toContain('&lt;b&gt;');
        });

        it('returns a format function as given', () => {
            const fn = (v: number) => `<i>${v}</i>`;
            expect(resolveChartFormat(fn)).toBe(fn);
        });
    });

    describe('validateChartFormat', () => {
        it('accepts a function and a missing format', () => {
            expect(validateChartFormat(v => String(v), 'format')).toEqual([]);
            expect(validateChartFormat(null, 'format')).toEqual([]);
        });

        it('reports a date format, since chart values are numbers', () => {
            expect(validateChartFormat('date', 'format')).toEqual([
                expect.stringMatching(/^format: 'date' is not a number format/)
            ]);
            expect(validateChartFormat({name: 'time', fmt: 'HH:mm'}, 'format')).toEqual([
                expect.stringMatching(/^format\.name: 'time' is not a number format/)
            ]);
        });

        it('checks a time format as a date format', () => {
            expect(validateChartFormat({name: 'time', fmt: 'HH:mm'}, 'format', 'date')).toEqual([]);
            expect(validateChartFormat('percent', 'format', 'date')).toEqual([
                expect.stringMatching(/^format: 'percent' is not a date format/)
            ]);
        });

        it('reports the problems of a format reference under its path', () => {
            expect(validateChartFormat({name: 'percent', precision: 1}, 'format')).toEqual([]);
            expect(validateChartFormat({name: 'number', prefix: 5}, 'axes[0].format')).toEqual([
                expect.stringMatching(/^axes\[0\]\.format\.prefix: /)
            ]);
        });
    });
});
