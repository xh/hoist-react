/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {GroupingChooserLocalModel} from '@xh/hoist/cmp/grouping/impl/GroupingChooserLocalModel';
import {sortableList} from '@xh/hoist/cmp/sortablelist';
import {box, div, filler, frame, hframe, placeholder, vbox, vframe} from '@xh/hoist/cmp/layout';
import {popover} from '@xh/hoist/cmp/popover';
import type {ComponentSize, Side} from '@xh/hoist/core';
import {hoistCmp, useLocalModel, uses} from '@xh/hoist/core';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {useInputSize} from '@xh/hoist/cmp/input/impl/InputSize';
import {select} from '@xh/hoist/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import '@xh/hoist/desktop/register';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {menu} from '@xh/hoist/desktop/cmp/menu';
import {elemWithin, getTestId} from '@xh/hoist/utils/js';
import {composeRefs, splitLayoutProps} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {isEmpty, isNil} from 'lodash';
import './GroupingChooser.scss';
import type {ReactElement, ReactNode} from 'react';

export interface GroupingChooserProps extends ButtonProps<GroupingChooserModel> {
    /**
     * Title for value-editing portion of popover, or null to suppress.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    editorTitle?: ReactNode;

    /**
     * Text to represent empty state (i.e. value = null or []).
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    emptyText?: string;

    /**
     * Side of the popover, relative to the value-editing controls, on which the Favorites list
     * should be rendered, if enabled. App-wide default settable via `GroupingChooser.defaults`.
     */
    favoritesSide?: Side;

    /**
     * Title for favorites-list portion of popover, or null to suppress.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    favoritesTitle?: ReactNode;

    /**
     * Icon for the trigger button, or null for none.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    icon?: ReactElement;

    /** Min height in pixels of the popover menu itself. */
    popoverMinHeight?: number;

    /** Position of popover relative to target button. */
    popoverPosition?: 'bottom' | 'top';

    /**
     * Size of the trigger. Defaults to the size of a compact toolbar or panel header that holds
     * it, else `standard`.
     */
    size?: ComponentSize;

    /**
     * Width in pixels of the popover menu itself.
     * If unspecified, will default based on favorites enabled status + side.
     * App-wide default settable via `GroupingChooser.defaults`.
     */
    popoverWidth?: number;

    /**
     * True (default) to style trigger button background and borders to match inputs. Set to false
     * to render an outlined button instead. App-wide default settable via
     * `GroupingChooser.defaults`.
     */
    styleButtonAsInput?: boolean;
}

/**
 * App-wide overridable defaults for {@link GroupingChooser} - settable via
 * `GroupingChooser.defaults`. See the matching props on {@link GroupingChooserProps}.
 */
export interface GroupingChooserDefaults {
    editorTitle?: ReactNode;
    emptyText?: string;
    favoritesSide?: Side;
    favoritesTitle?: ReactNode;
    icon?: ReactElement;
    /** Leave null to size each popover based on its favorites enabled status + side. */
    popoverWidth?: number;
    styleButtonAsInput?: boolean;
}

/**
 * Control for selecting a list of dimensions for grouping APIs, with built-in support for
 * drag-and-drop reordering and user-managed favorites.
 *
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
        editorTitle: 'Group By',
        emptyText: 'Ungrouped',
        favoritesSide: 'right',
        favoritesTitle: 'Favorites',
        icon: null,
        popoverWidth: null,
        styleButtonAsInput: true
    },

    render(props, ref) {
        const {defaults} = GroupingChooser,
            {
                model,
                className,
                editorTitle = defaults.editorTitle,
                emptyText = defaults.emptyText,
                favoritesSide = defaults.favoritesSide,
                favoritesTitle = defaults.favoritesTitle,
                icon = defaults.icon,
                popoverWidth = defaults.popoverWidth,
                popoverMinHeight,
                popoverPosition = 'bottom',
                size,
                styleButtonAsInput = defaults.styleButtonAsInput,
                testId,
                ...rest
            } = props,
            impl = useLocalModel(GroupingChooserLocalModel),
            inputSize = useInputSize(size),
            {value, allowEmpty, persistFavorites} = model,
            {editorIsOpen} = impl,
            isOpen = editorIsOpen,
            label = isEmpty(value) && allowEmpty ? emptyText : model.getValueLabel(value),
            [layoutProps, buttonProps] = splitLayoutProps(rest),
            favesClassNameMod = `faves-${persistFavorites ? favoritesSide : 'disabled'}`,
            favesTB = isTB(favoritesSide);

        return box({
            ref: ref ? composeRefs(ref, impl.viewRef) : impl.viewRef,
            className: classNames(className, inputSize.className),
            ...layoutProps,
            children: popover({
                isOpen,
                popoverClassName: `xh-grouping-chooser-popover xh-grouping-chooser-popover--${favesClassNameMod}`,
                // Left align editor to keep in place when button changing size when commitOnChange: true
                position: `${popoverPosition}-left` as const,
                minimal: false,
                children: button({
                    icon,
                    text: label,
                    title: label,
                    tabIndex: -1,
                    className: classNames(
                        'xh-grouping-chooser-button',
                        styleButtonAsInput &&
                            'xh-grouping-chooser-button--as-input xh-button--as-input'
                    ),
                    // Input mode relies on the `--as-input` class for its chrome, so renders
                    // minimal. Button mode renders outlined, to match the ViewManager trigger.
                    ...(styleButtonAsInput ? {minimal: true} : {outlined: true}),
                    // Drawn as an input, the trigger takes its height, font and insets from the
                    // input tokens.
                    size: inputSize.size,
                    active: isOpen,
                    ...buttonProps,
                    onClick: () => impl.toggleEditor(),
                    testId
                }),
                content: popoverCmp({
                    model: impl,
                    editorTitle,
                    emptyText,
                    favoritesSide,
                    favoritesTitle,
                    popoverWidth: popoverWidth || (persistFavorites && !favesTB ? 500 : 250),
                    popoverMinHeight,
                    testId
                }),
                onInteraction: (nextOpenState, e) => {
                    if (isOpen && nextOpenState === false) {
                        // Clicks on this instance's own button toggle via its onClick.
                        const target = e?.target as HTMLElement,
                            onTrigger =
                                target &&
                                elemWithin(target, 'xh-grouping-chooser-button') &&
                                impl.viewRef.current?.contains(target);
                        if (!onTrigger) impl.commitPendingValueAndClose(); // Incl. route change
                    }
                }
            })
        });
    }
});

//------------------
// Editor
//------------------
const popoverCmp = hoistCmp.factory<GroupingChooserLocalModel>({
    render({
        model,
        editorTitle,
        emptyText,
        favoritesSide,
        favoritesTitle,
        popoverWidth,
        popoverMinHeight,
        testId
    }) {
        const {parentModel} = model,
            {persistFavorites} = parentModel,
            favesTB = isTB(favoritesSide),
            isFavesFirst = favoritesSide === 'left' || favoritesSide === 'top',
            items = [
                editor({
                    editorTitle,
                    emptyText,
                    testId: getTestId(testId, 'editor')
                }),
                favoritesChooser({
                    // Omit if favorites generally disabled, or if none saved yet AND in top/bottom
                    // orientation - the empty state looks clumsy in that case. Show when empty in
                    // left/right orientation to avoid large jump in popover width.
                    omit: !parentModel.persistFavorites || (!parentModel.hasFavorites && favesTB),
                    favoritesSide,
                    favoritesTitle,
                    testId: getTestId(testId, 'favorites')
                })
            ],
            itemsContainer = !persistFavorites ? frame : favesTB ? vframe : hframe;

        if (isFavesFirst) {
            items.reverse();
        }

        return panel({
            className: 'xh-grouping-chooser-popover__inner',
            width: popoverWidth,
            minHeight: popoverMinHeight,
            children: itemsContainer({children: items}),
            bbar: toolbar({
                compact: true,
                omit: !parentModel.persistFavorites,
                children: [filler(), favoritesAddBtn({testId})]
            })
        });
    }
});

const editor = hoistCmp.factory<GroupingChooserLocalModel>({
    render({editorTitle, emptyText, testId}) {
        return vbox({
            className: 'xh-grouping-chooser__editor',
            testId,
            children: [
                div({
                    className: 'xh-popup__title',
                    children: editorTitle,
                    omit: isNil(editorTitle)
                }),
                dimensionList({emptyText, testId}),
                addLevelSelect({testId})
            ]
        });
    }
});

const dimensionList = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, emptyText, testId}) {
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
            itemRenderer: (dimension, {index}) => dimensionRow({dimension, idx: index, testId})
        });
    }
});

const dimensionRow = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, dimension, idx, testId}) {
        // The options for this select include its current value
        const options = model.getDimSelectOpts([...model.availableDims, dimension]),
            levelTestId = getTestId(testId, `level-${dimension}`);

        return div({
            className: 'xh-grouping-chooser__row',
            children: [
                select({
                    className: 'xh-grouping-chooser__row__select',
                    options,
                    value: dimension,
                    flex: 1,
                    testId: getTestId(levelTestId, 'select'),
                    onChange: newDim => model.replacePendingDimAtIdx(newDim, idx)
                }),
                button({
                    icon: Icon.delete(),
                    intent: 'danger',
                    className: 'xh-grouping-chooser__row__remove-btn',
                    testId: getTestId(levelTestId, 'remove-btn'),
                    onClick: () => model.removePendingDimAtIdx(idx)
                })
            ]
        });
    }
});

const addLevelSelect = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, testId}) {
        if (!model.isAddEnabled) return null;

        const options = model.getDimSelectOpts();
        return div({
            className: 'xh-grouping-chooser__add-control',
            children: select({
                // A new key when the options change clears the select's typed text.
                key: JSON.stringify(options),
                options,
                placeholder: 'Add level...',
                leftIcon: Icon.add(),
                flex: 1,
                hideDropdownIndicator: true,
                hideSelectedOptionCheck: true,
                testId: getTestId(testId, 'add-select'),
                onChange: newDim => model.addPendingDim(newDim)
            })
        });
    }
});

//------------------
// Favorites
//------------------
const favoritesChooser = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, favoritesSide, favoritesTitle, testId}) {
        const {parentModel} = model,
            {favoritesOptions: options, hasFavorites} = parentModel;

        return vbox({
            className: `xh-grouping-chooser__favorites xh-grouping-chooser__favorites--${favoritesSide}`,
            testId,
            children: [
                div({
                    className: 'xh-popup__title',
                    children: favoritesTitle,
                    omit: isNil(favoritesTitle)
                }),
                hasFavorites
                    ? menu({
                          menuItems: options.map(({value, label}) => ({
                              text: label,
                              className: 'xh-grouping-chooser__favorites__favorite',
                              // The action commits and closes, so the menu must not close first
                              // and commit the editor's draft.
                              keepMenuOpen: true,
                              actionFn: () => {
                                  model.setPendingValue(value);
                                  model.commitPendingValueAndClose();
                              },
                              rightElement: button({
                                  icon: Icon.delete(),
                                  intent: 'danger',
                                  onClick: () => parentModel.removeFavorite(value)
                              })
                          }))
                      })
                    : placeholder('No favorites saved.')
            ]
        });
    }
});

const favoritesAddBtn = hoistCmp.factory<GroupingChooserLocalModel>({
    render({model, testId}) {
        return button({
            text: 'Save as Favorite',
            icon: Icon.favorite(),
            className: 'xh-grouping-chooser__favorites__add-btn',
            testId: getTestId(testId, 'favorites-add-btn'),
            omit: !model.parentModel.persistFavorites,
            disabled: !model.isAddFavoriteEnabled,
            onClick: () => model.addPendingAsFavorite()
        });
    }
});

const isTB = (favoritesSide: Side) => favoritesSide === 'top' || favoritesSide === 'bottom';
