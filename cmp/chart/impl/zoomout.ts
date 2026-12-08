/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

/**
 * Transform the "select right-to-left" gesture into "zoom out" for charts with x-axis or xy
 * zooming. On an xy chart, it zooms out both axes.
 * Gesture can be used in place of the default "reset zoom" button.
 */
export function installZoomoutGesture(Highcharts) {
    if (!Highcharts) return;
    Highcharts.wrap(Highcharts.Chart.prototype, 'init', function (proceed) {
        proceed.apply(this, Array.prototype.slice.call(arguments, 1));

        const {container} = this,
            {chart} = this.options,
            zoomType = chart.zooming?.type ?? chart.zoomType;

        if (zoomType != 'x' && zoomType != 'xy') return;

        let selectFrom, selectTo, pixelDiff;
        Highcharts.addEvent(container, 'mousedown', e => {
            selectFrom = this.pointer.normalize(e).chartX;
        });

        Highcharts.addEvent(container, 'mouseup', e => {
            selectTo = this.pointer.normalize(e).chartX;
            pixelDiff = selectTo - selectFrom;
        });

        Highcharts.addEvent(this, 'selection', e => {
            if (pixelDiff < 0) {
                // `undefined`'s preserve defaults, `false` disables animation. The 'zoom' trigger
                // matches the one Highcharts gives its own reset zoom button.
                const axes = zoomType == 'xy' ? [...this.xAxis, ...this.yAxis] : this.xAxis;
                axes?.forEach(it =>
                    it.setExtremes(undefined, undefined, undefined, false, {trigger: 'zoom'})
                );
                e.preventDefault();
            }
        });
    });
}
