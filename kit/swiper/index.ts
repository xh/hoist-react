import {elementFactory} from '@xh/hoist/core';
import {Swiper, SwiperSlide} from 'swiper/react';
import {EffectCreative} from 'swiper/modules';
import './styles.scss';

export {Swiper, SwiperSlide, EffectCreative};
export const swiper = elementFactory(Swiper),
    swiperSlide = elementFactory(SwiperSlide);
