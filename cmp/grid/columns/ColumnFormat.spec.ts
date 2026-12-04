/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Column, ColumnSpec} from '@xh/hoist/cmp/grid';
import {
    compactDate,
    date,
    dateTime,
    dateTimeSec,
    GridModel,
    number,
    time
} from '@xh/hoist/cmp/grid';
import {
    compactDateTextRenderer,
    dateTextRenderer,
    dateTimeSecTextRenderer,
    dateTimeTextRenderer,
    Formats,
    millionsTextRenderer,
    type NumberTextRendererOptions,
    numberTextRenderer,
    percentRenderer,
    timeTextRenderer
} from '@xh/hoist/format';
import {formatRegistry} from '@xh/hoist/format/impl/FormatRegistry';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * `Column.format` takes a named format as data and resolves it to the renderer that a column spec
 * written in code would set. Columns defined in stored or generated documents rely on it giving
 * the same text and cell classes as the matching renderer factory.
 */
describe('Column.format', () => {
    beforeAll(() => initTestAppAsync());
    afterEach(() => formatRegistry.reset());

    const values = [-1234567, -0.4, 0, 0.4, 1234567, null];

    it.each<[string, NumberTextRendererOptions]>([
        ['colorSpec: true', {precision: 1, ledger: true, colorSpec: true, label: true}],
        [
            'a colorSpec of class names',
            {precision: 1, colorSpec: {pos: 'app-gain', neg: 'app-loss'}}
        ]
    ])("gives the text and cellClassRules of the format's text renderer, with %s", (_, opts) => {
        const col = createColumn({format: {name: 'millions', ...opts}}),
            expected = millionsTextRenderer(opts);

        expect(col.renderer).toBeFalsy();
        expect(Object.keys(col.cellClassRules)).toEqual(Object.keys(expected.cellClassRules));
        values.forEach(value => {
            expect(col.textRenderer(value, null)).toBe(expected(value));
            Object.keys(expected.cellClassRules).forEach(cls => {
                const params = {value} as any;
                expect(col.cellClassRules[cls](params), `${cls} ${value}`).toBe(
                    expected.cellClassRules[cls](params)
                );
            });
        });
    });

    it('takes a format by name, and applies a preset', () => {
        Formats.register({name: 'pnl', base: 'number', precision: 0, ledger: true});
        const named = createColumn({format: 'number'}),
            preset = createColumn({format: {name: 'pnl', colorSpec: true}}),
            expected = numberTextRenderer({precision: 0, ledger: true, colorSpec: true});

        expect(named.textRenderer(1234.5678, null)).toBe(numberTextRenderer()(1234.5678));
        expect(preset.textRenderer(-1500, null)).toBe('(1,500)');
        expect(Object.keys(preset.cellClassRules)).toEqual(Object.keys(expected.cellClassRules));
    });

    it('uses the renderer of the format when an option needs markup', () => {
        const opts = {precision: 1, withSignGlyph: true, colorSpec: true} as const,
            col = createColumn({format: {name: 'percent', ...opts}});

        expect(col.textRenderer).toBeFalsy();
        expect(renderToStaticMarkup(col.renderer(-0.032, null))).toBe(
            renderToStaticMarkup(percentRenderer(opts)(-0.032))
        );

        [{labelCls: 'app-unit', label: 'x'}, {tooltip: true}]
            .map(it => createColumn({format: {name: 'number', ...it}}))
            .forEach(it => {
                expect(it.renderer).toBeTypeOf('function');
                expect(it.textRenderer).toBeFalsy();
            });
    });

    it('is ignored when the spec sets a renderer or text renderer', () => {
        const withText = createColumn({format: 'millions', textRenderer: v => `<${v}>`}),
            withRenderer = createColumn({format: 'millions', renderer: v => `[${v}]`});

        expect(withText.textRenderer(5, null)).toBe('<5>');
        expect(withRenderer.renderer(5, null)).toBe('[5]');
        expect(withRenderer.textRenderer).toBeFalsy();
        expect(withRenderer.format).toBe('millions');
    });

    it('takes a date format', () => {
        expect(createColumn({format: 'date'}).textRenderer(new Date(2026, 1, 8), null)).toBe(
            dateTextRenderer()(new Date(2026, 1, 8))
        );
    });

    it.each<[string, ColumnSpec, (v: unknown) => string, unknown]>([
        ['number', number, numberTextRenderer({}), 1234567.891],
        ['date', date, dateTextRenderer(), new Date(2026, 2, 5, 14, 30, 45)],
        ['time', time, timeTextRenderer(), new Date(2026, 2, 5, 14, 30, 45)],
        ['dateTime', dateTime, dateTimeTextRenderer(), new Date(2026, 2, 5, 14, 30, 45)],
        ['dateTimeSec', dateTimeSec, dateTimeSecTextRenderer(), new Date(2026, 2, 5, 14, 30, 45)],
        ['compactDate', compactDate, compactDateTextRenderer(), new Date(2020, 2, 5)]
    ])('renders the pre-built %s spec with its text renderer factory', (_, spec, expected, v) => {
        const col = createColumn(spec);
        expect(col.renderer).toBeFalsy();
        expect(col.textRenderer(v, null)).toBe(expected(v));
    });

    it('lets a format after a pre-built spec replace its format', () => {
        const col = createColumn({...number, format: {name: 'millions', precision: 1}});
        expect(col.align).toBe('right');
        expect(col.textRenderer(1234567, null)).toBe('1.2');
    });

    it('leaves alignment to the spec and the type of the store field', () => {
        expect(createColumn({format: 'millions'}).align).toBeUndefined();
        expect(createColumn({format: 'millions', align: 'center'}).align).toBe('center');

        const gridModel = createGridModel({
            store: {fields: [{name: 'a', type: 'number'}]},
            columns: [{field: 'a', format: 'millions'}]
        });
        expect(gridModel.getColumn('a').align).toBe('right');
    });

    it('renders values as text for an unknown name, without throwing', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        onTestFinished(() => {
            vi.restoreAllMocks();
        });

        const col = createColumn({format: 'bogus'});
        expect(col.textRenderer(1234.5, null)).toBe('1234.5');
    });

    it("blocks a default renderer from colDefaults, as a column's own renderer does", () => {
        const gridModel = createGridModel({
            colDefaults: {textRenderer: v => `<${v}>`, format: 'percent'},
            columns: [{field: 'a', format: {name: 'millions', label: true}}, {field: 'b'}]
        });

        expect(gridModel.getColumn('a').textRenderer(1234567, null)).toBe('1.2346m');
        expect(gridModel.getColumn('a').format).toEqual({name: 'millions', label: true});
        expect(gridModel.getColumn('b').textRenderer(5, null)).toBe('<5>');
    });

    it("blocks a format from colDefaults with a column's own renderer", () => {
        const gridModel = createGridModel({
            colDefaults: {format: 'percent'},
            columns: [{field: 'a', renderer: v => `[${v}]`}, {field: 'b'}]
        });

        expect(gridModel.getColumn('a').renderer(5, null)).toBe('[5]');
        expect(gridModel.getColumn('a').format).toBeNull();
        expect(gridModel.getColumn('b').textRenderer(0.5, null)).toBe('50.00%');
    });
});

function createGridModel(config: object) {
    const ret = new GridModel(config);
    onTestFinished(() => ret.destroy());
    return ret;
}

function createColumn(spec: Partial<ColumnSpec>): Column {
    return createGridModel({columns: [{field: 'value', ...spec}]}).getColumn('value');
}
