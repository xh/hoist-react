/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, placeholder, vbox} from '@xh/hoist/cmp/layout';
import type {BoxProps, HoistProps} from '@xh/hoist/core';
import {hoistCmp, refreshContextView, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {swiper, swiperSlide} from '@xh/hoist/kit/swiper';
import {getTestId} from '@xh/hoist/utils/js';
import {getLayoutProps} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {isEmpty} from 'lodash';
import type {KeyboardEvent} from 'react';
import './Carousel.scss';
import {CarouselModel} from './CarouselModel';
import {carouselSlide} from './impl/CarouselSlide';

export interface CarouselProps extends HoistProps<CarouselModel>, BoxProps {
    /** True (default) to show previous and next arrows. */
    arrows?: boolean;

    /** True (default) to show indicator dots. */
    dots?: boolean;
}

/**
 * Show one slide at a time, with arrows, indicator dots, swipe gestures and arrow keys to move
 * between them. See {@link CarouselModel}.
 */
export const [Carousel, carousel] = hoistCmp.withFactory<CarouselProps>({
    displayName: 'Carousel',
    model: uses(CarouselModel, {publishMode: 'limited'}),
    className: 'xh-carousel',

    render({model, arrows = true, dots = true, className, testId, ...props}) {
        const {slides, activeIndex} = model,
            layoutProps = getLayoutProps(props);

        // Default flex = 'auto' if no dimensions / flex specified.
        if (layoutProps.width == null && layoutProps.height == null && layoutProps.flex == null) {
            layoutProps.flex = 'auto';
        }

        if (isEmpty(slides)) {
            return vbox({
                ...layoutProps,
                className,
                testId,
                children: placeholder(model.emptyText)
            });
        }

        const onKeyDown = (e: KeyboardEvent) => {
            // Ignore keys typed into a slide's own inputs.
            if (e.target !== e.currentTarget) return;
            if (e.key === 'ArrowLeft') model.activatePrevSlide();
            else if (e.key === 'ArrowRight') model.activateNextSlide();
            else return;
            e.preventDefault();
        };

        return refreshContextView({
            model: model.refreshContextModel,
            children: vbox({
                ...layoutProps,
                className,
                testId,
                tabIndex: 0,
                role: 'region',
                'aria-roledescription': 'carousel',
                onKeyDown,
                onMouseEnter: () => (model.isHovered = true),
                onMouseLeave: () => (model.isHovered = false),
                children: [
                    swiper({
                        className: 'xh-carousel__swiper',
                        slidesPerView: 1,
                        initialSlide: activeIndex,
                        onSwiper: s => model.setSwiper(s),
                        onSlideChange: s => model.onSwiperSlideChange(s),
                        children: slides.map(slide =>
                            swiperSlide({
                                key: slide.id,
                                children: carouselSlide({
                                    model: slide,
                                    testId: getTestId(testId, slide.id)
                                })
                            })
                        )
                    }),
                    ...(arrows ? [arrow(model, 'prev'), arrow(model, 'next')] : []),
                    dots ? indicatorDots(model) : null
                ]
            })
        });
    }
});

function arrow(model: CarouselModel, dir: 'prev' | 'next') {
    const isPrev = dir === 'prev',
        enabled = isPrev ? model.hasPrev : model.hasNext;

    return div({
        key: dir,
        className: `xh-carousel__arrow xh-carousel__arrow--${dir}`,
        role: 'button',
        'aria-label': isPrev ? 'Previous slide' : 'Next slide',
        'aria-disabled': !enabled,
        onClick: () => (isPrev ? model.activatePrevSlide() : model.activateNextSlide()),
        children: isPrev ? Icon.chevronLeft() : Icon.chevronRight()
    });
}

function indicatorDots(model: CarouselModel) {
    return div({
        key: 'dots',
        className: 'xh-carousel__dots',
        role: 'tablist',
        children: model.slides.map(slide =>
            div({
                key: slide.id,
                className: classNames('xh-carousel__dot', {
                    'xh-carousel__dot--active': slide.isActive
                }),
                role: 'tab',
                title: slide.title as string,
                'aria-label': slide.title as string,
                'aria-selected': slide.isActive,
                onClick: () => model.activateSlide(slide.id)
            })
        )
    });
}
