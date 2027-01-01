import type {Thunkable} from '@xh/hoist/core/types/Types';
import {isFunction} from 'lodash';

/**
 * @internal
 */
export function isOmitted(obj?: {omit?: Thunkable<boolean>}): boolean {
    return isFunction(obj?.omit) ? obj.omit() : !!obj?.omit;
}
