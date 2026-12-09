/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorBoundary} from '@xh/hoist/cmp/error/ErrorBoundary';
import {box, frame, vbox, vframe} from '@xh/hoist/cmp/layout';
import type {BoxProps, HoistModel, HoistProps, Intent, Some, TaskObserver} from '@xh/hoist/core';
import {
    hoistCmp,
    refreshContextView,
    useContextModel,
    uses,
    type ContextMenuSpec
} from '@xh/hoist/core';
import {loadingIndicator} from '@xh/hoist/cmp/loadingindicator';
import {mask} from '@xh/hoist/cmp/mask';
import type {BannerProps} from '@xh/hoist/desktop/cmp/banner';
import {banner} from '@xh/hoist/desktop/cmp/banner';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {type HotkeyConfig, useContextMenu, useHotkeys} from '@xh/hoist/desktop/hooks';
import '@xh/hoist/desktop/register';
import {getTestId, logWarn} from '@xh/hoist/utils/js';
import {splitLayoutProps} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {castArray, isString, omitBy} from 'lodash';
import type {ReactElement, ReactNode} from 'react';
import {Children, cloneElement, isValidElement, useLayoutEffect, useRef} from 'react';
import {modalSupport} from '../modalsupport/ModalSupport';
import {panelHeader} from './impl/PanelHeader';
import {resizeContainer} from './impl/ResizeContainer';
import './Panel.scss';
import {PanelModel} from './PanelModel';

export interface PanelProps<M extends PanelModel = PanelModel>
    extends HoistProps<M>, Omit<BoxProps, 'title'> {
    /** True to style panel header (if displayed) with reduced padding and font-size. */
    compactHeader?: boolean;

    /** CSS class name specific to the panel's header. */
    headerClassName?: string;

    /**
     * Intent to color the panel's header. The header takes a solid intent background, and its
     * title, icon, and minimal header buttons render in white. Default is the standard header.
     */
    headerIntent?: Intent;

    /** Items to be added to the right-side of the panel's header. */
    headerItems?: ReactNode[];

    /** An icon placed at the left-side of the panel's header. */
    icon?: ReactElement;

    /** Icon to be used when the panel is collapsed. Defaults to `icon`. */
    collapsedIcon?: ReactElement;

    /** Context menu to show on a right-click within this panel. */
    contextMenu?: ContextMenuSpec;

    /**
     * Keyboard shortcuts for the panel, listed in the hotkeys dialog (press `?`).
     * @see useHotkeys() for more information on accepted values for this prop.
     */
    hotkeys?: HotkeyConfig[];

    /**
     * LoadingIndicator to render on this panel. Set to:
     *   + a ReactElement specifying a LoadingIndicator,
     *   + true for a default LoadingIndicator,
     *   + one or more tasks for a default LoadingIndicator bound to the tasks
     *   + the string 'onLoad' for a default LoadingIndicator bound to the loading of the current model.
     */
    loadingIndicator?: Some<TaskObserver> | ReactElement | boolean | 'onLoad';

    /**
     * Mask to render on this panel. Set to:
     *   + a ReactElement specifying a Mask instance,
     *   + true for a default mask,
     *   + one or more tasks for a default load mask bound to the tasks
     *   + the string 'onLoad' for a default load mask bound to the loading of the current model.
     */
    mask?: Some<TaskObserver> | ReactElement | boolean | 'onLoad';

    /**
     * One or more banners to show within the panel, for info, warning, or error states that
     * apply to its contents. Set to a {@link PanelBannerSpec}, a message string for a default
     * 'primary' banner, or a ReactElement. Banners render between the top toolbar and the
     * panel's contents by default - set `position: 'bottom'` on a spec to show above the bottom
     * toolbar instead. Null entries are ignored, supporting conditional banners.
     */
    banner?: Some<PanelBannerSpec | string | ReactElement>;

    /**
     * A toolbar to be docked at the top of the panel.
     * If specified as an array, items will be passed as children to a Toolbar component.
     */
    tbar?: ReactNode;

    /**
     * A toolbar to be docked at the bottom of the panel.
     * If specified as an array, items will be passed as children to a Toolbar component.
     */
    bbar?: ReactNode;

    /** Title text added to the panel's header. */
    title?: ReactNode;

    /** Title to be used when the panel is collapsed. Defaults to `title`. */
    collapsedTitle?: ReactNode;

    /** Additional props to pass to the inner frame hosting the panel's `children`. */
    contentBoxProps?: BoxProps;

    /** Allow the panel content area to scroll vertically. */
    scrollable?: boolean;
}

/** Config for a banner shown via {@link PanelProps.banner}. */
export interface PanelBannerSpec extends BannerProps {
    /** Where to show the banner - above (default) or below the panel's contents. */
    position?: 'top' | 'bottom';
}

export interface PanelDefaults {
    compactHeader?: boolean;
}

/**
 * A Panel container builds on the lower-level layout components to offer a header element
 * w/standardized styling, title, and Icon as well as support for top and bottom toolbars.
 *
 * Panels also support resizing and collapsing their contents via its `model` prop. Provide an
 * optional {@link PanelModel} config as a prop to enable and customize these features.
 *
 * A Panel will accept a ref argument to provide access to its top level DOM element.
 */
export const [Panel, panel] = hoistCmp.withFactory<PanelProps, PanelDefaults>({
    displayName: 'Panel',
    model: uses(PanelModel, {
        fromContext: false,
        publishMode: 'limited',
        createDefault: () => new PanelModel({collapsible: false, resizable: false, xhImpl: true})
    }),
    className: 'xh-panel',
    defaults: {
        compactHeader: false
    },

    render({model, className, testId, domAttrs, ...props}, ref) {
        const contextModel = useContextModel('*');

        let wasDisplayed = useRef(false),
            [layoutProps, nonLayoutProps] = splitLayoutProps(props);

        const {defaults} = Panel,
            {
                tbar,
                bbar,
                banner: bannerProp,
                title,
                icon,
                compactHeader = defaults.compactHeader,
                collapsedTitle,
                collapsedIcon,
                headerClassName,
                headerIntent,
                headerItems,
                mask: maskProp,
                loadingIndicator: loadingIndicatorProp,
                contextMenu,
                hotkeys,
                contentBoxProps,
                scrollable,
                children,
                ...rest
            } = nonLayoutProps;

        useLayoutEffect(() => {
            model.enforceSizeLimits();
        });

        // 1) Pre-process layout
        // Block unwanted use of padding props, which will separate the panel's header
        // and bottom toolbar from its edges in a confusing way.
        layoutProps = omitBy(layoutProps, (v, k) => k.startsWith('padding'));

        // Give Panels a default flexing behavior if no dimensions / flex specified.
        if (layoutProps.width == null && layoutProps.height == null && layoutProps.flex == null) {
            layoutProps.flex = 'auto';
        }

        // 2) Prepare 'core' contents according to collapsed state
        const {
            resizable,
            collapsible,
            isRenderedCollapsed,
            renderMode,
            vertical,
            showSplitter,
            refreshContextModel,
            modalSupportModel,
            errorBoundaryModel
        } = model;

        if (isRenderedCollapsed) {
            delete layoutProps[`min${vertical ? 'Height' : 'Width'}`];
            delete layoutProps[vertical ? 'height' : 'width'];
        }

        let coreContents = null;
        if (
            !isRenderedCollapsed ||
            renderMode === 'always' ||
            (renderMode === 'lazy' && wasDisplayed.current)
        ) {
            const parseToolbar = barSpec => {
                return barSpec instanceof Array ? toolbar(barSpec) : barSpec || null;
            };

            const banners = parseBanners(bannerProp);
            coreContents = vframe({
                style: {display: isRenderedCollapsed ? 'none' : 'flex'},
                children: Children.toArray([
                    parseToolbar(tbar),
                    banners.top,
                    frame({
                        display: scrollable ? 'block' : 'flex',
                        ...contentBoxProps,
                        className: classNames('xh-panel__content', contentBoxProps?.className),
                        flexDirection: contentBoxProps?.flexFlow
                            ? undefined
                            : (contentBoxProps?.flexDirection ?? 'column'),
                        overflowY: scrollable ? 'auto' : contentBoxProps?.overflowY,
                        children
                    }),
                    banners.bottom,
                    parseToolbar(bbar)
                ])
            });
        }
        if (!isRenderedCollapsed) wasDisplayed.current = true;

        // decorate with hooks (internally conditional, of course)
        coreContents = useContextMenu(coreContents, contextMenu);
        coreContents = useHotkeys(coreContents, hotkeys);

        // Apply error boundary to content *excluding* header and affordances.
        if (errorBoundaryModel) {
            coreContents = errorBoundary({
                model: errorBoundaryModel,
                testId: getTestId(testId, 'error'),
                children: coreContents
            });
        }

        // 3) Prepare core layout with header above core.  This is what layout props are trampolined to
        let item = vbox({
            className: 'xh-panel__inner',
            children: [
                panelHeader({
                    title,
                    icon,
                    compact: compactHeader,
                    collapsedTitle,
                    collapsedIcon,
                    className: headerClassName,
                    intent: headerIntent,
                    headerItems,
                    titleTestId: getTestId(testId, 'title')
                }),
                coreContents,
                parseLoadDecorator(maskProp, 'mask', contextModel),
                parseLoadDecorator(loadingIndicatorProp, 'loadingIndicator', contextModel)
            ],
            ...rest
        });

        // 4) Additional optional wrappers
        if (refreshContextModel) {
            item = refreshContextView({model: refreshContextModel, children: item});
        }

        // 5) Return wrapped in resizable + modal affordances if needed, or equivalent layout box

        const useResizeContainer = resizable || collapsible || showSplitter;

        // For modalSupport, create additional frame that will follow content to portal and apply
        // className and testId accordingly
        if (modalSupportModel) {
            item = modalSupport({
                model: modalSupportModel,
                children: frame({
                    children: item,
                    className: model.isModal ? className : undefined,
                    testId: model.isModal ? testId : undefined,
                    domAttrs: model.isModal ? domAttrs : undefined
                })
            });
        }

        // Only apply testId / domAttrs once - to the modal frame above, or here.
        testId = model.isModal ? undefined : testId;
        domAttrs = model.isModal ? undefined : domAttrs;

        return useResizeContainer
            ? resizeContainer({ref, children: item, className, testId, domAttrs})
            : box({ref, children: item, className, testId, domAttrs, ...layoutProps});
    }
});

function parseBanners(propVal: PanelProps['banner']) {
    const ret = {top: [], bottom: []};
    castArray(propVal).forEach(spec => {
        if (!spec) return;
        if (isValidElement<BannerProps>(spec)) {
            ret.top.push(cloneElement(spec, {className: bannerClass(spec.props.className, 'top')}));
            return;
        }
        const {
            position = 'top',
            className,
            ...rest
        }: PanelBannerSpec = isString(spec) ? {message: spec} : (spec as PanelBannerSpec);
        ret[position].push(banner({...rest, className: bannerClass(className, position)}));
    });
    return ret;
}

function bannerClass(className: string, position: 'top' | 'bottom') {
    return classNames(className, 'xh-panel__banner', `xh-panel__banner--${position}`);
}

function parseLoadDecorator(propVal: any, propName: string, ctxModel: HoistModel) {
    const cmp = (propName === 'mask' ? mask : loadingIndicator) as any;
    if (isValidElement(propVal)) return propVal;
    if (propVal === true) return cmp({isDisplayed: true});
    if (propVal === 'onLoad') {
        const loadObserver = ctxModel?.loadObserver;
        if (!loadObserver) {
            logWarn(
                `Cannot use 'onLoad' for '${propName}'. The linked context model (${ctxModel?.constructor.name} ${ctxModel?.xhId}) must enable LoadSupport to support this feature.`,
                Panel
            );
            return null;
        }
        return cmp({bind: loadObserver, spinner: true});
    }
    return cmp({bind: propVal, spinner: true});
}
