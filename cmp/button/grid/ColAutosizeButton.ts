/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {GridAutosizeOptions} from '@xh/hoist/cmp/grid';
import type {GridLikeModel} from '@xh/hoist/cmp/grid';
import {isGridLikeModel} from '@xh/hoist/cmp/grid/impl/GridLikeModel';
import {hoistCmp, useContextModel} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {logError, withDefault} from '@xh/hoist/utils/js';
import type {ButtonProps} from '../Button';
import {button} from '../Button';

export interface ColAutosizeButtonProps extends ButtonProps {
    /**
     * GridModel, or a model wrapping one, to which this button should bind. Will find the
     * nearest in context if not provided.
     */
    gridModel?: GridLikeModel;

    /** Options for the grid autosize. */
    autosizeOptions?: Omit<GridAutosizeOptions, 'mode'>;
}

/**
 * A convenience button to autosize visible Grid columns.
 */
export const [ColAutosizeButton, colAutosizeButton] = hoistCmp.withFactory<ColAutosizeButtonProps>({
    displayName: 'ColAutosizeButton',
    className: 'xh-col-autosize-button',
    model: false,

    render(
        {
            className,
            icon,
            title,
            tooltip,
            onClick,
            gridModel: boundModel,
            disabled,
            autosizeOptions = {},
            ...rest
        },
        ref
    ) {
        const gridModel = withDefault(
            boundModel,
            useContextModel<GridLikeModel>(isGridLikeModel)
        )?.innerGridModel;

        // Validate bound model available and suitable for use, unless the app handles the click.
        if (!onClick) {
            if (!gridModel) {
                logError(
                    'No GridModel available - provide via a `gridModel` prop or context - button will be disabled.',
                    ColAutosizeButton
                );
                disabled = true;
            } else if (!gridModel.autosizeEnabled) {
                logError(
                    'Autosize not enabled on bound GridModel - button will be disabled.',
                    ColAutosizeButton
                );
                disabled = true;
            }
        }

        onClick =
            onClick ??
            (() =>
                gridModel.autosizeAsync({
                    showMask: true,
                    ...autosizeOptions
                }));

        return button({
            ref,
            icon: withDefault(icon, Icon.magic()),
            title,
            tooltip: title || tooltip ? tooltip : 'Autosize columns',
            disabled: withDefault(disabled, gridModel?.empty),
            className,
            onClick,
            ...rest
        });
    }
});
