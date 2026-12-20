/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {compact, isEmpty} from 'lodash';
import type {ReactElement, ReactNode} from 'react';

import {button, menuButton} from '@xh/hoist/cmp/button';
import {card} from '@xh/hoist/cmp/card';
import {chip} from '@xh/hoist/cmp/chip';
import {textInput} from '@xh/hoist/cmp/input';
import {a, box, filler, hbox, vbox} from '@xh/hoist/cmp/layout';
import {spinner} from '@xh/hoist/cmp/spinner';
import {text} from '@xh/hoist/cmp/text';
import type {MenuItemLike} from '@xh/hoist/core';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {required} from '@xh/hoist/data';
import {fmtDateTime} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';
import {copyToClipboard, downloadBlob} from '@xh/hoist/utils/js';

import type {DifferEnvModel} from './DifferEnvModel';
import {DifferModel} from './DifferModel';
import {isDifferUrl} from './DifferUtils';

/**
 * Strip of cards across the top of the differ, one per environment. Each shows if the environment
 * is reachable, who the user is there and what access they have.
 *
 * @internal
 */
export const differEnvBar = hoistCmp.factory({
    displayName: 'DifferEnvBar',
    model: uses(DifferModel),

    render({model}) {
        return hbox({
            className: 'xh-differ__env-bar',
            children: [
                // The cards scroll. The actions stay in view after them.
                hbox({
                    className: 'xh-differ__env-list',
                    children: model.envs.map(env => envCard({key: env.id, env}))
                }),
                vbox({
                    className: 'xh-differ__env-actions',
                    children: [
                        addEnvButton(),
                        // Boxed to match the menu target that wraps the Add button, so the two
                        // share the height equally.
                        box({
                            className: 'xh-differ__env-action',
                            children: button({
                                text: 'Refresh',
                                icon: Icon.refresh(),
                                outlined: true,
                                tooltip: 'Reload all environments',
                                onClick: () => model.refreshAsync()
                            })
                        })
                    ]
                })
            ]
        });
    }
});

const envCard = hoistCmp.factory<DifferModel>(({model, env}) => {
    const {status, statusIntent, statusText, isReady} = env as DifferEnvModel;

    return card({
        className: 'xh-differ__env',
        title: env.name,
        icon: status ? STATUS_ICONS[status] : spinner({compact: true}),
        // Color marks only the environments that need attention.
        intent: isReady ? null : statusIntent,
        children: [
            hbox({
                className: 'xh-differ__env-status',
                alignItems: 'center',
                children: [
                    chip({children: statusText, intent: statusIntent, minimal: true}),
                    filler(),
                    envMenuButton({env})
                ]
            }),
            text({
                // A caption stays on one line. This text wraps.
                type: 'description',
                className: 'xh-differ__env-info',
                title: env.url,
                // One line for the facts of a ready environment. Help for a failed one wraps.
                truncate: isReady,
                children: isReady ? getInfoLine(env) : getStatusHelp(env)
            })
        ]
    });
});

const envMenuButton = hoistCmp.factory<DifferModel>(({model, env}) =>
    menuButton({
        icon: Icon.ellipsisVertical(),
        minimal: true,
        menuItems: () => getEnvMenuItems(env, model)
    })
);

const addEnvButton = hoistCmp.factory<DifferModel>(({model}) =>
    menuButton({
        text: 'Add',
        icon: Icon.add(),
        outlined: true,
        menuItems: [
            {
                text: 'Environment by URL...',
                icon: Icon.globe(),
                actionFn: () => promptForRemoteEnvAsync(model)
            },
            '-',
            {
                text: 'Snapshot from clipboard',
                icon: Icon.paste(),
                actionFn: () => model.addSnapshotFromClipboardAsync()
            },
            {
                text: 'Snapshot from file...',
                icon: Icon.fileText(),
                actionFn: () => (model.isSnapshotChooserOpen = true)
            }
        ]
    })
);

//------------------------
// Implementation
//------------------------
const STATUS_ICONS: Record<string, ReactElement> = {
    ready: Icon.checkCircle(),
    unreachable: Icon.xCircle(),
    wrongApp: Icon.xCircle(),
    unauthenticated: Icon.lock(),
    forbidden: Icon.accessDenied(),
    error: Icon.warning()
};

function getInfoLine(env: DifferEnvModel): string {
    const {info, timestamp, isSnapshot} = env;
    if (isSnapshot) return `Taken ${fmtDateTime(timestamp)}`;
    return compact([info.appVersion ? `v${info.appVersion}` : null, info.username]).join(' | ');
}

/** What the user can do about an environment that failed to load. */
function getStatusHelp(env: DifferEnvModel): ReactNode {
    const retry = (label: string) => a({children: label, onClick: () => env.refreshAsync()}),
        open = a({children: 'Open this environment', href: env.url, target: '_blank'});

    switch (env.status) {
        case 'unreachable':
            return ['No response. Check the URL, then ', retry('retry'), '.'];
        case 'wrongApp':
            return 'This URL serves a different application.';
        case 'unauthenticated':
            return [open, ' to sign in, then ', retry('retry'), '.'];
        case 'forbidden':
            return ['Your account there is not an admin. ', retry('Retry'), ' once it is.'];
        case 'error':
            return ['Its records could not be loaded. ', retry('Retry'), '.'];
        default:
            return null;
    }
}

function getEnvMenuItems(env: DifferEnvModel, model: DifferModel): MenuItemLike[] {
    const {isLocal, isSnapshot, isReady, url} = env,
        snapshotText = () => JSON.stringify(env.createSnapshot(), null, 2);

    return [
        {
            text: 'Reload',
            icon: Icon.refresh(),
            hidden: isSnapshot,
            actionFn: () => env.refreshAsync()
        },
        {
            text: 'Open in new tab',
            icon: Icon.openExternal(),
            hidden: isLocal || isSnapshot,
            actionFn: () => window.open(url, '_blank')
        },
        '-',
        {
            text: 'Copy snapshot',
            icon: Icon.copy(),
            hidden: isSnapshot,
            disabled: !isReady,
            actionFn: async () => {
                await copyToClipboard(snapshotText());
                XH.successToast(
                    `Snapshot of ${env.name} copied. Add it to this tool in another environment to compare.`
                );
            }
        },
        {
            text: 'Download snapshot',
            icon: Icon.download(),
            hidden: isSnapshot,
            disabled: !isReady,
            actionFn: () =>
                downloadBlob(
                    new Blob([snapshotText()], {type: 'application/json'}),
                    `${XH.appCode}-${env.entityName}s-${env.name}.json`
                )
        },
        '-',
        {
            text: 'Remove',
            icon: Icon.delete(),
            intent: 'danger',
            hidden: isLocal,
            actionFn: () => model.removeEnv(env)
        }
    ];
}

async function promptForRemoteEnvAsync(model: DifferModel) {
    const url = await XH.prompt<string>({
        title: 'Add Environment',
        icon: Icon.globe(),
        message: 'Enter the root URL of this app in another environment.',
        input: {
            item: textInput({placeholder: 'https://app-uat.example.com', autoFocus: true}),
            rules: [
                required,
                ({value}) => (isDifferUrl(value?.trim()) ? null : 'Enter a full URL, with https://')
            ]
        },
        confirmProps: {text: 'Add', intent: 'primary'}
    });
    if (url !== false && !isEmpty(url)) model.addRemoteEnv({url: url.trim()});
}
