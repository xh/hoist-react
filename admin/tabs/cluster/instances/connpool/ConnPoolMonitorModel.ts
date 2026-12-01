/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {exportFilenameWithDate} from '@xh/hoist/admin/AdminUtils';
import {timestampNoYear} from '@xh/hoist/admin/columns';
import {BaseInstanceModel} from '@xh/hoist/admin/tabs/cluster/instances/BaseInstanceModel';
import {ChartModel} from '@xh/hoist/cmp/chart';
import {GridModel} from '@xh/hoist/cmp/grid';
import {br, fragment} from '@xh/hoist/cmp/layout';
import type {LoadSpec, PlainObject} from '@xh/hoist/core';
import {managed, XH} from '@xh/hoist/core';
import {fmtTime} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';
import {bindable, bindableRef} from '@xh/hoist/mobx';
import {forOwn, sortBy} from 'lodash';

export class ConnPoolMonitorModel extends BaseInstanceModel {
    override telemetryPrefix = 'xh.client.admin.connPool';

    @bindable accessor enabled: boolean = true;
    @bindableRef accessor poolConfiguration: PlainObject = {};

    @managed gridModel: GridModel;
    @managed chartModel: ChartModel;

    constructor() {
        super();
        this.gridModel = new GridModel({
            enableExport: true,
            exportOptions: {filename: exportFilenameWithDate('conn-pool-monitor')},
            filterModel: true,
            sortBy: 'timestamp|desc',
            store: {idSpec: 'timestamp'},
            headerMenuDisplay: 'hover',
            colDefaults: {filterable: true, align: 'right'},
            columns: [
                {...timestampNoYear},
                {field: 'size'},
                {field: 'active'},
                {field: 'idle'},
                {field: 'waitCount'},
                {field: 'borrowed'},
                {field: 'returned'},
                {field: 'created'},
                {field: 'released'},
                {field: 'reconnected'},
                {field: 'removeAbandoned'},
                {field: 'releasedIdle'}
            ]
        });

        this.chartModel = new ChartModel({
            highchartsConfig: {
                chart: {
                    zoomType: 'x',
                    animation: false
                },
                plotOptions: {
                    series: {
                        animation: false,
                        marker: {enabled: false}
                    }
                },
                title: {text: null},
                xAxis: {
                    type: 'datetime',
                    labels: {
                        formatter: function () {
                            return fmtTime(this.value);
                        }
                    }
                },
                yAxis: [
                    {
                        floor: 0,
                        title: {text: '# Connections'},
                        offset: 0
                    }
                ],
                tooltip: {outside: true, shared: true}
            }
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        const {gridModel, chartModel} = this;

        return this.runner({loadSpec})
            .span('load')
            .run(async ctx => {
                const resp = await XH.fetchJson(
                    {
                        url: 'connectionPoolMonitorAdmin/snapshots',
                        params: {instance: this.instanceName}
                    },
                    ctx
                );

                const {enabled, snapshots, poolConfiguration} = resp;
                this.enabled = enabled;
                this.poolConfiguration = poolConfiguration;
                if (!enabled) {
                    this.clear();
                    return;
                }

                // Server returns map by timestamp - flatted to array and load into grid records.
                let snaps = [];
                forOwn(snapshots, (snap, ts) => {
                    snaps.push({timestamp: parseInt(ts), ...snap});
                });
                snaps = sortBy(snaps, 'timestamp');
                gridModel.loadData(snaps);

                // Process further for chart series.
                const sizeSeries = [],
                    activeSeries = [];

                snaps.forEach(snap => {
                    sizeSeries.push([snap.timestamp, snap.size]);
                    activeSeries.push([snap.timestamp, snap.active]);
                });

                chartModel.setSeries([
                    {
                        name: 'Size',
                        data: sizeSeries,
                        color: 'var(--xh-chart-color-1)',
                        step: true
                    },
                    {
                        name: 'Active',
                        data: activeSeries,
                        color: 'var(--xh-chart-color-2)',
                        step: true
                    }
                ]);
            })
            .catch(e => this.handleLoadException(e, loadSpec));
    }

    async takeSnapshotAsync() {
        await this.runner()
            .span('takeSnapshot')
            .linkTo(this.loadObserver)
            .fetchJson({
                url: 'connectionPoolMonitorAdmin/takeSnapshot',
                method: 'POST',
                params: {instance: this.instanceName}
            })
            .then(async () => {
                await this.refreshAsync();
                XH.successToast('Updated snapshot loaded.');
            })
            .catchDefault();
    }

    async resetStatsAsync() {
        await this.runner()
            .span('resetStats')
            .fetchJson({
                url: 'connectionPoolMonitorAdmin/resetStats',
                method: 'POST',
                params: {instance: this.instanceName}
            })
            .linkTo(this.loadObserver)
            .then(async () => {
                await this.refreshAsync();
                XH.successToast('Connection pool stats reset.');
            })
            .catchDefault();
    }

    /**
     * Close all pooled JDBC connections on this instance, or across the cluster. Idle connections
     * close immediately, in-use connections close when returned. Discards connections holding
     * stale database session state - e.g. permissions granted after the pool was populated.
     */
    async purgeConnectionsAsync(entireCluster: boolean) {
        const {instanceName, loadObserver} = this;

        const confirmed = await XH.confirm({
            message: fragment(
                `This will close all pooled database connections ${entireCluster ? 'for all instances in this cluster' : 'for instance ' + instanceName}.`,
                br(),
                br(),
                'Idle connections will be closed immediately and in-use connections closed when returned to the pool. New connections will be opened on demand.'
            ),
            confirmProps: {
                text: 'Purge Connections',
                icon: Icon.database(),
                intent: 'warning',
                outlined: true,
                autoFocus: false
            }
        });
        if (!confirmed) return;

        await this.runner()
            .span('purgeConnections')
            .fetchJson({
                url: 'connectionPoolMonitorAdmin/purgeConnections',
                method: 'POST',
                params: {instance: entireCluster ? null : instanceName}
            })
            .linkTo(loadObserver)
            .then(async () => {
                await this.refreshAsync();
                XH.successToast('Connection pools purged.');
            })
            .catchDefault();
    }

    private clear() {
        this.gridModel.clear();
        this.chartModel.clear();
    }
}
