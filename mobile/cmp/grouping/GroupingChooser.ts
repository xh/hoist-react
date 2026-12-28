/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {GroupingChooserLocalModel} from '@xh/hoist/cmp/grouping/impl/GroupingChooserLocalModel';
import {sortableList} from '@xh/hoist/cmp/sortablelist';
import {box, div, filler, hbox, placeholder, span} from '@xh/hoist/cmp/layout';
import {hoistCmp, useLocalModel, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {select} from '@xh/hoist/cmp/input';
import '@xh/hoist/mobile/register';
import {dialogPanel, panel} from '@xh/hoist/mobile/cmp/panel';
import {splitLayoutProps} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';
import type {ReactElement} from 'react';

import './GroupingChooser.scss';

export interface GroupingChooserProps extends ButtonProps<GroupingChooserModel> {
    /**
     * Custom title for editor dialog, or null to suppress.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    dialogTitle?: string;
    /**
     * Text to represent empty state (i.e. value = null or []).
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    emptyText?: string;
    /**
     * Icon for the trigger button, or null for none.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    icon?: ReactElement;
}

/**
 * App-wide overridable defaults for {@link GroupingChooser} - settable via
 * `GroupingChooser.defaults`. See the matching props on {@link GroupingChooserProps}.
 */
export interface GroupingChooserDefaults {
    dialogTitle?: string;
    emptyText?: string;
    icon?: ReactElement;
}

/**
 * Control for selecting a list of dimensions for grouping APIs.
 * @see GroupingChooserModel
 */
export const [GroupingChooser, groupingChooser] = hoistCmp.withFactory<
    GroupingChooserProps,
    GroupingChooserDefaults
>({
    displayName: 'GroupingChooser',
    model: uses(GroupingChooserModel),
    className: 'xh-grouping-chooser',
    defaults: {
        dialogTitle: 'Choose Group By',
        emptyText: 'Ungrouped',
        icon: null
    },

    render(props, ref) {
        const {defaults} = GroupingChooser,
            {
                model,
                className,
                dialogTitle = defaults.dialogTitle,
                emptyText = defaults.emptyText,
                icon = defaults.icon,
                ...rest
            } = props,
            impl = useLocalModel(GroupingChooserLocalModel),
            {value, allowEmpty} = model,
            label = isEmpty(value) && allowEmpty ? emptyText : model.getValueLabel(value),
            [layoutProps, buttonProps] = splitLayoutProps(rest);

        return box({
            ref,
            className,
            ...layoutProps,
            children: [
                button({
                    className: 'xh-grouping-chooser-button',
                    icon,
                    text: span(label),
                    ...buttonProps,
                    onClick: () => impl.toggleEditor()
                }),
                dialogCmp({model: impl, dialogTitle, emptyText})
            ]
        });
    }
});

const dialogCmp = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, dialogTitle, emptyText}) {
        const {parentModel} = model;
        return dialogPanel({
            isOpen: model.editorIsOpen,
            onClose: () => model.closeEditor(),
            title: dialogTitle,
            icon: Icon.treeList(),
            children: [
                editor({emptyText}),
                favoritesChooser({omit: !parentModel.persistFavorites})
            ],
            bbar: [
                filler(),
                button({
                    text: 'Cancel',
                    minimal: true,
                    onClick: () => model.closeEditor()
                }),
                button({
                    text: 'Apply',
                    icon: Icon.check(),
                    intent: 'primary',
                    outlined: true,
                    disabled: !model.isValid,
                    onClick: () => model.commitPendingValueAndClose()
                })
            ]
        });
    }
});

//------------------
// Editor
//------------------
const editor = hoistCmp.factory({
    model: false,
    render({emptyText}) {
        return panel({
            className: 'xh-grouping-chooser__editor',
            scrollable: true,
            children: [dimensionList({emptyText}), addLevelSelect()]
        });
    }
});

const dimensionList = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, emptyText}) {
        const {parentModel, pendingValue} = model;
        if (isEmpty(pendingValue)) {
            return parentModel.allowEmpty
                ? div({className: 'xh-grouping-chooser__empty', children: emptyText})
                : null;
        }

        return sortableList({
            className: 'xh-grouping-chooser__list',
            value: pendingValue,
            itemKey: dim => dim,
            getItemLabel: dim => parentModel.getDimDisplayName(dim),
            onChange: value => model.setPendingValue(value),
            itemRenderer: (dimension, {index}) => dimensionRow({dimension, idx: index})
        });
    }
});

const dimensionRow = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, dimension, idx}) {
        // The options for this select include its current value
        const options = model.getDimSelectOpts([...model.availableDims, dimension]);

        return div({
            className: 'xh-grouping-chooser__row',
            children: [
                select({
                    className: 'xh-grouping-chooser__row__select',
                    options,
                    value: dimension,
                    flex: 1,
                    hideDropdownIndicator: true,
                    onChange: newDim => model.replacePendingDimAtIdx(newDim, idx)
                }),
                button({
                    icon: Icon.delete(),
                    className: 'xh-grouping-chooser__row__remove-btn',
                    minimal: true,
                    onClick: () => model.removePendingDimAtIdx(idx)
                })
            ]
        });
    }
});

const addLevelSelect = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model}) {
        if (!model.isAddEnabled) return null;

        const options = model.getDimSelectOpts();
        return div({
            className: 'xh-grouping-chooser__add-control',
            children: select({
                // A new key when the options change clears the select's typed text.
                key: JSON.stringify(options),
                options,
                placeholder: 'Add level...',
                flex: 1,
                hideDropdownIndicator: true,
                hideSelectedOptionCheck: true,
                onChange: newDim => model.addPendingDim(newDim)
            })
        });
    }
});

//------------------
// Favorites
//------------------
const favoritesChooser = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model}) {
        const {parentModel} = model,
            {favoritesOptions: options} = parentModel,
            {isAddFavoriteEnabled} = model,
            items = isEmpty(options)
                ? [placeholder('No favorites saved.')]
                : options.map(it => favoriteItem(it));

        return panel({
            title: 'Favorites',
            icon: Icon.favorite(),
            className: 'xh-grouping-chooser__favorites',
            scrollable: true,
            children: [
                ...items,
                button({
                    text: 'Add current',
                    icon: Icon.add({intent: 'success'}),
                    className: 'xh-grouping-chooser__favorites__add-btn',
                    outlined: true,
                    omit: !isAddFavoriteEnabled,
                    onClick: () => model.addPendingAsFavorite()
                })
            ]
        });
    }
});

const favoriteItem = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, value, label}) {
        const {parentModel} = model;
        return hbox({
            className: 'xh-grouping-chooser__favorites__favorite',
            children: [
                button({
                    text: label,
                    minimal: true,
                    flex: 1,
                    onClick: () => {
                        parentModel.setValue(value);
                        model.closeEditor();
                    }
                }),
                button({
                    icon: Icon.delete(),
                    minimal: true,
                    onClick: () => parentModel.removeFavorite(value)
                })
            ]
        });
    }
});
