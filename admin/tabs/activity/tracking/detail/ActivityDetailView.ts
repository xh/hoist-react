/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textInput} from '@xh/hoist/cmp/input';
import {naSpan, valOrNa} from '@xh/hoist/admin/AdminUtils';
import {badgeRenderer, elapsedRenderer} from '@xh/hoist/admin/columns';
import {form} from '@xh/hoist/cmp/form';
import {grid, gridCountLabel} from '@xh/hoist/cmp/grid';
import {a, br, div, filler, h3, hframe, placeholder, span} from '@xh/hoist/cmp/layout';
import {tooltip} from '@xh/hoist/cmp/tooltip';
import {creates, hoistCmp} from '@xh/hoist/core';
import {colChooserButton, exportButton} from '@xh/hoist/desktop/cmp/button';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {gridFindField} from '@xh/hoist/desktop/cmp/grid';
import {jsonInput} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {dateTimeSecRenderer} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon/Icon';
import {isNil} from 'lodash';
import {ActivityDetailModel} from './ActivityDetailModel';

export const activityDetailView = hoistCmp.factory({
    displayName: 'ActivityDetailView',
    model: creates(ActivityDetailModel),

    render({model, ...props}) {
        return panel({
            className: 'xh-admin-activity-detail',
            tbar: tbar(),
            ...props,
            children: [grid({flex: 1}), detailRecPanel()]
        });
    }
});

const tbar = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    return toolbar({
        compact: true,
        children: [
            filler(),
            gridCountLabel({unit: 'entry'}),
            '-',
            gridFindField({width: 250}),
            colChooserButton(),
            exportButton()
        ]
    });
});

// Discrete outer panel to retain sizing across master/detail selection changes.
const detailRecPanel = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const {persistWith} = model;

    return panel({
        collapsedTitle: 'Activity Details',
        collapsedIcon: Icon.info(),
        compactHeader: true,
        modelConfig: {
            side: 'bottom',
            defaultSize: 400,
            persistWith: persistWith
                ? {...persistWith, path: `${persistWith.path}.singleActivityDetailPanel`}
                : null
        },
        children: detailRecForm()
    });
});

const detailRecForm = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const {hasSelection, formModel} = model;
    return hasSelection
        ? form({
              fieldDefaults: {labelSide: 'left', readonlyRenderer: valOrNa},
              children: hframe(
                  div({
                      className: 'xh-admin-activity-detail__form',
                      style: {flex: 1},
                      children: [
                          h3(Icon.info(), 'Activity'),
                          formField({field: 'severity', label: 'Severity'}),
                          formField({
                              field: 'username',
                              readonlyRenderer: username => {
                                  if (!username) return naSpan();
                                  const {impersonating} = formModel.values,
                                      impSpan = impersonating
                                          ? span({
                                                className: 'xh-text-color-accent',
                                                children: ` (impersonating ${impersonating})`
                                            })
                                          : null;
                                  return span(username, impSpan);
                              }
                          }),
                          formField({field: 'clientAppCode'}),
                          formField({field: 'category'}),
                          formField({field: 'msg'}),
                          formField({
                              field: 'elapsed',
                              readonlyRenderer: elapsedRenderer,
                              omit: isNil(formModel.values.elapsed)
                          }),
                          formField({
                              field: 'dateCreated',
                              readonlyRenderer: dateTimeSecRenderer({})
                          }),
                          formField({
                              field: 'correlationId',
                              readonlyRenderer: badgeRenderer,
                              omit: !formModel.values.correlationId
                          }),
                          h3(Icon.idBadge(), 'Session IDs'),
                          formField({
                              field: 'loadId',
                              readonlyRenderer: badgeRenderer,
                              omit: !formModel.values.loadId
                          }),
                          formField({
                              field: 'tabId',
                              readonlyRenderer: badgeRenderer,
                              omit: !formModel.values.tabId
                          }),
                          formField({
                              field: 'instance',
                              label: 'Server',
                              readonlyRenderer: badgeRenderer,
                              omit: !formModel.values.instance
                          }),

                          h3(Icon.desktop(), 'Client App / Browser'),
                          formField({
                              field: 'appVersion',
                              readonlyRenderer: appVersion => {
                                  if (!appVersion) return naSpan();
                                  const {appEnvironment} = formModel.values;
                                  return `${appVersion} (${appEnvironment})`;
                              }
                          }),
                          formField({field: 'device', label: 'Device'}),
                          formField({field: 'browser'}),
                          formField({field: 'userAgent'}),
                          formField({
                              field: 'url',
                              readonlyRenderer: hyperlinkVal
                          })
                      ]
                  }),
                  additionalDataPanel()
              )
          })
        : placeholder(Icon.detail(), 'Select an activity tracking record to view details.');
});

const additionalDataPanel = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const item = model.formattedData
        ? jsonInput({
              readonly: true,
              width: '100%',
              height: '100%',
              showCopyButton: true,
              value: model.formattedData
          })
        : placeholder({
              children: [
                  model.hasExtraTrackData ? Icon.filter() : null,
                  model.hasExtraTrackData
                      ? 'Additional data available, but hidden by path filter below.'
                      : 'No additional data available.'
              ]
          });

    return panel({
        flex: 1,
        className: 'xh-border-left',
        children: [
            h3(Icon.json(), 'Additional Data'),
            item,
            toolbar(
                textInput({
                    placeholder: 'Path filter(s)...',
                    leftIcon: Icon.filter({
                        intent: model.formattedDataFilterPath ? 'warning' : null
                    }),
                    commitOnChange: true,
                    enableClear: true,
                    flex: 1,
                    bind: 'formattedDataFilterPath'
                }),
                tooltip({
                    children: Icon.questionCircle({className: 'xh-margin-right'}),
                    content: span(
                        'Specify one or more dot-delimited paths to filter the JSON data displayed above.',
                        br(),
                        'Separate multiple paths that you wish to include with a | character.'
                    )
                })
            )
        ]
    });
});

const hyperlinkVal = v => (v ? a({href: v, children: v, target: '_blank'}) : '-');
