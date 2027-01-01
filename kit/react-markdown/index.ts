import {type ElementFactory, elementFactory} from '@xh/hoist/core';
import ReactMarkdown, {type Options} from 'react-markdown';

export {ReactMarkdown};
export const reactMarkdown: ElementFactory<Readonly<Options>> = elementFactory(ReactMarkdown);
