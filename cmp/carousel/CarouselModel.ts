/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {TabModel} from '@xh/hoist/cmp/tab';
import {TabContainerModel} from '@xh/hoist/cmp/tab';
import type {Content, RefreshContextModel, RefreshMode, Thunkable} from '@xh/hoist/core';
import {HoistModel, managed} from '@xh/hoist/core';
import {bindable, computed} from '@xh/hoist/mobx';
import {Timer} from '@xh/hoist/utils/async';
import {isObject} from 'lodash';
import type {ReactNode} from 'react';
import type {Swiper} from 'swiper/types';

/** Render modes for carousel slides. Slides must stay mounted while they slide out of view. */
export type CarouselRenderMode = 'always' | 'lazy';

export interface CarouselSlideConfig {
    /** Unique ID. */
    id: string;

    /** Label for the slide's indicator dot, used for its tooltip and by screen readers. */
    title?: string;

    /** Item to be rendered by this slide. */
    content: Content;

    /** True to leave this slide out of the carousel. Can be changed at runtime. */
    disabled?: boolean;

    /** True to skip this slide entirely. */
    omit?: Thunkable<boolean>;

    /** Strategy for rendering this slide. Defaults to the carousel's mode. */
    renderMode?: CarouselRenderMode;

    /** Strategy for refreshing this slide. Defaults to the carousel's mode. */
    refreshMode?: RefreshMode;
}

export interface CarouselAutoplayConfig {
    /** Time each slide shows before advancing, in ms. Default 5000. */
    interval?: number;

    /** True (default) to pause while the pointer is over the carousel. */
    pauseOnHover?: boolean;
}

export interface CarouselConfig {
    /** Slides to be displayed. */
    slides: CarouselSlideConfig[];

    /** ID of the slide to show first. Defaults to the first enabled slide. */
    defaultSlideId?: string;

    /** True to wrap from the last slide to the first, and back. Default false. */
    loop?: boolean;

    /** True or config to advance slides on a timer. Autoplay always wraps. Default false. */
    autoplay?: boolean | CarouselAutoplayConfig;

    /** Default strategy for rendering slides. Default 'lazy'. */
    renderMode?: CarouselRenderMode;

    /** Default strategy for refreshing slides. Default 'onShowLazy'. */
    refreshMode?: RefreshMode;

    /** Placeholder to display if no slides are enabled. */
    emptyText?: ReactNode;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

/**
 * Model for a Carousel, which shows one slide at a time with arrows, indicator dots and swipe
 * gestures to move between them.
 *
 * Slides are held by an internal TabContainerModel, which provides active-slide state, render and
 * refresh modes, and a refresh context. Routing, activity tracking and persistence are not
 * supported.
 */
export class CarouselModel extends HoistModel {
    declare config: CarouselConfig;

    readonly loop: boolean;
    readonly autoplayInterval: number;
    readonly pauseOnHover: boolean;
    readonly emptyText: ReactNode;

    /** True while the pointer is over the carousel. Set by the component. */
    @bindable accessor isHovered = false;

    /** @internal */
    @managed readonly tabContainerModel: TabContainerModel;

    @managed private autoplayTimer: Timer;
    private swiper: Swiper;

    constructor({
        slides,
        defaultSlideId = null,
        loop = false,
        autoplay = false,
        renderMode = 'lazy',
        refreshMode = 'onShowLazy',
        emptyText = 'No slides to display.',
        xhName = null
    }: CarouselConfig) {
        super();
        this.xhName = xhName;
        this.loop = loop;
        this.emptyText = emptyText;

        this.tabContainerModel = new TabContainerModel({
            tabs: slides,
            defaultTabId: defaultSlideId,
            renderMode,
            refreshMode,
            emptyText,
            xhImpl: true,
            xhName: this.childXhName('tabContainerModel')
        });

        const autoplayCfg = isObject(autoplay) ? autoplay : autoplay ? {} : null;
        this.autoplayInterval = autoplayCfg ? (autoplayCfg.interval ?? 5000) : null;
        this.pauseOnHover = autoplayCfg?.pauseOnHover ?? true;
        if (autoplayCfg) {
            this.autoplayTimer = Timer.create({
                runFn: () => this.activateNextSlide(true),
                interval: () => (this.isPaused ? -1 : this.autoplayInterval),
                delay: true
            });
        }

        // Model is the source of truth - move Swiper to match it.
        this.addReaction({
            track: () => this.activeIndex,
            run: idx => {
                const {swiper} = this;
                if (swiper && !swiper.destroyed && idx >= 0 && swiper.activeIndex !== idx) {
                    swiper.slideTo(idx);
                }
            }
        });
    }

    /** Enabled slides, in display order. */
    @computed
    get slides(): TabModel[] {
        return this.tabContainerModel.tabs.filter(it => !it.disabled);
    }

    get activeSlide(): TabModel {
        return this.tabContainerModel.activeTab;
    }

    get activeSlideId(): string {
        return this.tabContainerModel.activeTabId;
    }

    @computed
    get activeIndex(): number {
        return this.slides.indexOf(this.activeSlide);
    }

    get hasPrev(): boolean {
        return this.loop || this.activeIndex > 0;
    }

    get hasNext(): boolean {
        return this.loop || this.activeIndex < this.slides.length - 1;
    }

    get isPaused(): boolean {
        return this.pauseOnHover && this.isHovered;
    }

    get refreshContextModel(): RefreshContextModel {
        return this.tabContainerModel.refreshContextModel;
    }

    findSlide(id: string): TabModel {
        return this.tabContainerModel.findTab(id);
    }

    activateSlide(id: string) {
        this.tabContainerModel.setActiveTabId(id);
    }

    activatePrevSlide(cycle: boolean = this.loop) {
        this.tabContainerModel.activatePrevTab(cycle);
    }

    activateNextSlide(cycle: boolean = this.loop) {
        this.tabContainerModel.activateNextTab(cycle);
    }

    //------------------------
    // Swiper integration
    //------------------------
    /** @internal */
    setSwiper(swiper: Swiper) {
        this.swiper = swiper;
    }

    /** @internal - called when the user swipes to a new slide. */
    onSwiperSlideChange(swiper: Swiper) {
        const slide = this.slides[swiper.activeIndex];
        if (slide && !slide.isActive) this.activateSlide(slide.id);
    }
}
