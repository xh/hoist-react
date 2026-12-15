/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {isString, unescape} from 'lodash';

/**
 * Text cells of export data rows, unescaped from the HTML-escaped text the chart draws. Highcharts
 * quotes each text cell without escaping quotes inside it, so they are doubled here, as CSV
 * requires. Mutates and returns `rows`.
 * @internal
 */
export function unescapeCsvRows(rows: any[][]): any[][] {
    rows.forEach(row =>
        row.forEach((cell, idx) => {
            if (isString(cell)) row[idx] = unescape(cell).replaceAll('"', '""');
        })
    );
    return rows;
}

/**
 * The chart's data as CSV, with text cells unescaped by {@link unescapeCsvRows}. Requires the
 * Highcharts `export-data` module.
 * @internal
 */
export function getUnescapedCsv(chart: any): string {
    const removeListener = Highcharts.addEvent(chart, 'exportData', e =>
        unescapeCsvRows(e.dataRows)
    );
    try {
        return chart.getCSV(true);
    } finally {
        removeListener();
    }
}
