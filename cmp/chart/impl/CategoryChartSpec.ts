/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isFunction, isNil, isPlainObject, omit} from 'lodash';
import type {CategoryChartConfig} from '@xh/hoist/cmp/chart/CategoryChartModel';
import type {CategorySeriesSpec} from '@xh/hoist/cmp/chart/CategoryChartTypes';
import {
    CATEGORY_CHART_TYPES,
    CATEGORY_SERIES_SPEC_KEYS,
    CATEGORY_SERIES_TYPES,
    DEFAULT_CATEGORY_AXIS_ID
} from './CategorySpecSupport';
import {
    categoryColorsTarget,
    resolveCategoryAxes,
    resolveCategoryLogAxes,
    resolveCategorySeriesLayout
} from './CategoryOptions';
import {withSeriesDefaults} from './ChartSeriesSupport';
import {type ChartFieldLike, DASH_STYLES, indexFields, SpecProblems} from './ChartSpecSupport';

/**
 * The definition of a category chart: the keys of {@link CategoryChartConfig} that describe the
 * chart, without the store, callbacks and other keys that stay in code.
 * @internal
 */
export type CategoryChartSpec = Omit<
    CategoryChartConfig,
    | 'store'
    | 'seriesDefaults'
    | 'persistWith'
    | 'contextMenu'
    | 'onPointClick'
    | 'emptyText'
    | 'hideEmptyTextBeforeLoad'
    | 'appData'
    | 'xhName'
>;

/** Keys of {@link CategoryChartSpec}. @internal */
export const CATEGORY_CHART_SPEC_KEYS = [
    'title',
    'subtitle',
    'legend',
    'tooltip',
    'categoryField',
    'categoryTitle',
    'categoryFormat',
    'categoryColors',
    'type',
    'axes',
    'series',
    'stacking',
    'valueLines',
    'highchartsConfig'
] as const satisfies readonly (keyof CategoryChartSpec)[];

// Fails to compile if a key of CategoryChartSpec is missing from the list above.
type MissingSpecKeys = Exclude<keyof CategoryChartSpec, (typeof CATEGORY_CHART_SPEC_KEYS)[number]>;
const specKeysComplete: [MissingSpecKeys] extends [never] ? true : never = true;
void specKeysComplete;

/** @internal */
export interface ValidateCategoryChartSpecOptions {
    /**
     * Fields available to the spec, as names or `{name, type}`. When given, field references
     * are checked, and so are field types where known.
     */
    fields?: ChartFieldLike[];

    /**
     * False to report any `highchartsConfig`, at the top level or on a series, as a problem.
     * Default true. A `highchartsConfig` can set any Highcharts option, including HTML
     * formatters, URLs and script loading, so check a spec from a source the app does not trust
     * with false.
     */
    allowHighchartsConfig?: boolean;

    /**
     * Defaults the model applies to every series, from its `seriesDefaults`. Used to decide
     * whether `categoryColors` applies, since a default can set a series' type or split.
     */
    seriesDefaults?: Partial<CategorySeriesSpec>;
}

/**
 * Check a category chart spec. Returns a list of problems, each prefixed by its path, such as
 * `series[1].field: unknown field 'pnll'`. Empty if the spec is valid.
 *
 * Pure, and needs no model, so framework code can check a spec before it builds a chart.
 * @internal
 */
export function validateCategoryChartSpec(
    spec: CategoryChartSpec,
    opts: ValidateCategoryChartSpecOptions = {}
): string[] {
    const p = new SpecProblems(),
        fields = indexFields(opts.fields),
        allowHc = opts.allowHighchartsConfig !== false;
    if (!p.checkObject(spec, CATEGORY_CHART_SPEC_KEYS, '')) return p.list;

    const s = spec as CategoryChartSpec,
        isPie = s.type === 'pie';
    p.checkString(s.title, 'title');
    p.checkString(s.subtitle, 'subtitle');
    p.checkLegend(s.legend, 'legend');
    p.checkTooltip(s.tooltip, 'tooltip');
    p.checkField(s.categoryField, 'categoryField', fields, true);
    p.checkString(s.categoryTitle, 'categoryTitle');
    // The label also keys each category, so a category format is a reference, never a function.
    if (isFunction(s.categoryFormat)) {
        p.add('categoryFormat', 'must be a format reference');
    } else {
        p.checkFormat(s.categoryFormat, 'categoryFormat', 'date');
    }
    p.checkEnum(s.type, CATEGORY_CHART_TYPES, 'type');
    p.checkColorMap(s.categoryColors, 'categoryColors');
    const defaultedSeries =
        Array.isArray(s.series) && !isEmpty(opts.seriesDefaults)
            ? s.series.map(it =>
                  isPlainObject(it) ? withSeriesDefaults(it, opts.seriesDefaults) : it
              )
            : s.series;
    if (!isNil(s.categoryColors) && !categoryColorsTarget(s.type, defaultedSeries)) {
        const only =
                Array.isArray(defaultedSeries) &&
                defaultedSeries.length === 1 &&
                isPlainObject(defaultedSeries[0])
                    ? defaultedSeries[0]
                    : null,
            isSign =
                only?.colorBy === 'sign' && categoryColorsTarget(s.type, [omit(only, 'colorBy')]);
        p.add(
            'categoryColors',
            isSign
                ? "not used with colorBy 'sign'"
                : 'applies only to a pie, or to a chart with one column series and no splitBy'
        );
    }

    // Axes
    const axisIds = p.checkIdList(s.axes, 'axes', (axis, path) => p.checkValueAxis(axis, path));
    const knownAxes = axisIds.size ? axisIds : new Set([DEFAULT_CATEGORY_AXIS_ID]);

    // Series
    if (isNil(s.series)) p.add('series', 'is required');
    if (isPie && Array.isArray(s.series) && s.series.length !== 1) {
        p.add('series', 'a pie chart takes exactly one series');
    }
    p.checkIdList(s.series, 'series', (series, path) => {
        p.checkObject(series, CATEGORY_SERIES_SPEC_KEYS, path);
        p.checkString(series.name, `${path}.name`);
        p.checkEnum(series.type, CATEGORY_SERIES_TYPES, `${path}.type`);
        p.checkField(series.field, `${path}.field`, fields, true);
        p.checkFieldType(series.field, VALUE_FIELD_TYPES, `${path}.field`, fields);
        p.checkField(series.splitBy, `${path}.splitBy`, fields);
        p.checkNumber(series.splitLimit, `${path}.splitLimit`, {positive: true});
        p.checkColorMap(series.splitColors, `${path}.splitColors`, {
            key: 'splitBy',
            present: !isNil(series.splitBy)
        });
        p.checkRef(series.axis, knownAxes, 'axis', `${path}.axis`);
        p.checkColor(series.color, `${path}.color`);
        p.checkEnum(series.colorBy, ['sign'], `${path}.colorBy`);
        if (series.colorBy === 'sign' && !isNil(series.splitColors)) {
            p.add(`${path}.splitColors`, "not used with colorBy 'sign'");
        }
        p.checkNumber(series.lineWidth, `${path}.lineWidth`);
        p.checkEnum(series.dashStyle, DASH_STYLES, `${path}.dashStyle`);
        p.checkFormat(series.format, `${path}.format`);
        p.checkBoolean(series.hidden, `${path}.hidden`);
        p.checkHighchartsConfig(series.highchartsConfig, `${path}.highchartsConfig`, allowHc);

        const isWaterfall = (series.type ?? s.type) === 'waterfall' && !isPie;
        ['sumField', 'intermediateSumField'].forEach(key => {
            p.checkField(series[key], `${path}.${key}`, fields);
            p.checkFieldType(series[key], SUM_FIELD_TYPES, `${path}.${key}`, fields);
            if (isNil(series[key])) return;
            if (!isWaterfall) {
                p.add(`${path}.${key}`, 'applies to waterfall series only');
            } else if (series[key] === series.field || series[key] === series.splitBy) {
                p.add(`${path}.${key}`, `must differ from the series' field and splitBy`);
            }
        });

        if (isPie) {
            if (!isNil(series.type)) p.add(`${path}.type`, 'not supported in a pie chart');
            if (!isNil(series.splitBy)) p.add(`${path}.splitBy`, 'not supported in a pie chart');
        }
    });
    p.checkLinkedSeries(s.series, 'series');
    checkLogAxes(p, s, defaultedSeries);

    p.checkEnum(s.stacking, ['normal', 'percent'], 'stacking');
    p.checkList(s.valueLines, 'valueLines', (line, path) =>
        p.checkValueLine(line, path, knownAxes)
    );

    p.checkHighchartsConfig(s.highchartsConfig, 'highchartsConfig', allowHc);

    return p.list;
}

//------------------
// Implementation
//------------------
/** Report a log axis that holds a waterfall or a percent stack. The model draws it as linear. */
function checkLogAxes(p: SpecProblems, spec: CategoryChartSpec, series: unknown) {
    if (spec.type === 'pie' || !Array.isArray(spec.axes) || !Array.isArray(series)) return;
    const axes = resolveCategoryAxes(spec).filter(isPlainObject);
    if (isEmpty(axes)) return;
    const layouts = series
            .filter(isPlainObject)
            .map(it => resolveCategorySeriesLayout(it, spec, axes)),
        logAxes = resolveCategoryLogAxes(spec, axes, layouts);
    spec.axes.forEach((axis, i) => {
        if (axis?.type === 'logarithmic' && !logAxes.has(axis.id)) {
            p.add(
                `axes[${i}].type`,
                'a logarithmic axis cannot draw a waterfall or a percent stack'
            );
        }
    });
}

const VALUE_FIELD_TYPES = ['number', 'int', 'auto'],
    SUM_FIELD_TYPES = ['bool', 'auto'];
