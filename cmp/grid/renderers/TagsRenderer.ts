import {isEmpty} from 'lodash';
import {chip} from '@xh/hoist/cmp/chip';
import {hbox} from '@xh/hoist/cmp/layout';
import './TagsRenderer.scss';
import type {ReactNode} from 'react';

export function tagsRenderer(v): ReactNode {
    if (isEmpty(v)) return null;

    return hbox({
        className: 'xh-tags-renderer',
        children: v.map(tag =>
            chip({
                className: 'xh-tags-renderer__tag',
                minimal: true,
                children: tag
            })
        )
    });
}
