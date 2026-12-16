/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ReactElement, ReactNode} from 'react';

import {a, div, hbox, p, vbox} from '@xh/hoist/cmp/layout';
import type {PropertyTableEntry} from '@xh/hoist/cmp/propertytable';
import {propertyTable} from '@xh/hoist/cmp/propertytable';
import type {HeadingProps} from '@xh/hoist/cmp/text';
import {heading, text} from '@xh/hoist/cmp/text';
import {hoistCmp, XH} from '@xh/hoist/core';
import {fmtDateTime} from '@xh/hoist/format';
import {Icon, xhLogo} from '@xh/hoist/icon';
import {fmtTimeZone} from '@xh/hoist/utils/impl';
import './AboutPanel.scss';

export const aboutPanel = hoistCmp.factory(() => {
    const get = (key: string) => XH.environmentService.get(key),
        timeZone = (prefix: string) =>
            fmtTimeZone(get(`${prefix}TimeZone`), get(`${prefix}TimeZoneOffset`));

    // Snapshot versions are tagged with a timestamp - show that in local time here
    // to aid in identifying when/if a snapshot has been updated.
    let hrVersion = get('hoistReactVersion');
    if (hrVersion.includes('SNAPSHOT.')) {
        const snapDate = new Date(parseInt(hrVersion.split('SNAPSHOT.')[1]));
        hrVersion += ` (${fmtDateTime(snapDate, {asHtml: true})})`;
    }

    return div({
        className: 'xh-admin-about-panel',
        children: vbox({
            className: 'xh-admin-about-panel__content',
            children: [
                section(2, Icon.info(), 'About this Application', [
                    ['App Name / Code', `${get('appName')} / ${get('appCode')}`],
                    ['Environment', get('appEnvironment')],
                    ['Instance Name', XH.environmentService.serverInstance],
                    ['Database', get('databaseConnectionString')],
                    [
                        'DB User / Create Mode',
                        `${get('databaseUser')} / ${get('databaseCreateMode')}`
                    ],
                    ['App Time Zone', timeZone('app')],
                    ['Server Time Zone', timeZone('server')],
                    ['Client Time Zone', timeZone('client')]
                ]),
                hbox({
                    className: 'xh-admin-about-panel__versions',
                    children: [
                        section(3, Icon.server(), 'Server', [
                            ['UI Server', `${get('appVersion')} (build ${get('appBuild')})`],
                            ['Hoist Core', get('hoistCoreVersion')],
                            ['Grails', get('grailsVersion')],
                            ['Java', get('javaVersion')]
                        ]),
                        section(3, Icon.desktop(), 'Client', [
                            ['JS Client', `${get('clientVersion')} (build ${get('clientBuild')})`],
                            ['Hoist React', hrVersion],
                            ['React', get('reactVersion')],
                            ['ag-Grid', get('agGridVersion')],
                            ['MobX', get('mobxVersion')]
                        ])
                    ]
                }),
                blurb()
            ]
        })
    });
});

//------------------
// Implementation
//------------------
function section(
    level: HeadingProps['level'],
    icon: ReactElement,
    title: string,
    rows: [string, ReactNode][]
) {
    const entries: PropertyTableEntry[] = rows.map(([label, value]) => ({
        label,
        value: value || null
    }));

    return vbox({
        className: 'xh-admin-about-panel__card',
        children: [
            heading({
                level,
                className: 'xh-admin-about-panel__card-header',
                children: [icon, title]
            }),
            propertyTable({
                className: 'xh-admin-about-panel__card-body',
                columns: 1,
                labelWidth: 150,
                labelAlign: 'right',
                dividers: true,
                nullDisplay: text({muted: true, children: 'Not available'}),
                entries
            })
        ]
    });
}

function blurb() {
    return hbox({
        className: 'xh-admin-about-panel__blurb',
        children: [
            xhLogo(),
            div(
                p(
                    'Built with Hoist, a toolkit for rapid application development from ',
                    a({
                        href: 'https://xh.io',
                        target: '_blank',
                        rel: 'noopener noreferrer',
                        children: 'Extremely Heavy'
                    }),
                    '.'
                ),
                p(
                    'Please contact ',
                    a({href: 'mailto:support@xh.io', children: 'support@xh.io'}),
                    ' with any questions.'
                )
            )
        ]
    });
}
