/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {throwIf} from '../utils/js';
import type {PersistOptions} from './';
import {PersistableState, PersistenceProvider, persistOptions} from './';

type FieldOrAccessorOrGetterContext =
    ClassFieldDecoratorContext | ClassAccessorDecoratorContext | ClassGetterDecoratorContext;

/**
 * Decorator to make a property "managed". Managed properties are designed to hold objects that
 * are created by the referencing object and that implement a `destroy()` method. On `destroy()`
 * of the owner, each managed property is destroyed. A value assigned after that - e.g. by an async
 * load that completes late - is destroyed immediately.
 *
 * Applies to plain class fields, `accessor` fields, and getters.
 *
 * @see HoistBase.markManaged
 */
export function managed(_value: any, context: FieldOrAccessorOrGetterContext): any {
    const {name, kind} = context;

    // Field decorators register via the returned initializer rather than `addInitializer`:
    // that callback is not reliably invoked for fields across transpilers, and the initializer
    // return is the spec-standard hook. Works under both SWC and Babel.
    if (kind === 'field') {
        return function (initialValue: any) {
            registerManaged(this, name as string);
            return initialValue;
        };
    } else {
        context.addInitializer(function () {
            registerManaged(this, name as string);
        });
    }
}

/**
 * Decorator to make a class property persistent.
 *
 * This decorator provides the same functionality as {@link HoistBase.markPersist}. See that method
 * for more details.
 *
 * Write `@persist` after the MobX decorator in source order: `@bindable @persist accessor foo`.
 * Decorators apply innermost first, so `@persist` only registers an init hook; init hooks then
 * run outermost first, so MobX makes the field observable before the persist hook reads it.
 *
 * See also `@persist.with`, a higher-order version of this decorator that allows for setting
 * property-specific persistence options.
 */
export function persist<This, V>(
    _value: ClassAccessorDecoratorTarget<This, V>,
    context: ClassAccessorDecoratorContext<This, V>
): ClassAccessorDecoratorResult<This, V> {
    return createPersistResult(context, null);
}

/**
 * Decorator to make a class property persistent. This is a higher-order version of `@persist`.
 * Use this variant as a function to provide custom PersistOptions.
 */
persist.with = function (options: PersistOptions) {
    return function <This, V>(
        _value: ClassAccessorDecoratorTarget<This, V>,
        context: ClassAccessorDecoratorContext<This, V>
    ): ClassAccessorDecoratorResult<This, V> {
        return createPersistResult(context, options);
    };
};

//---------------------
// Implementation
//---------------------
function registerManaged(instance: any, name: string) {
    const target = Object.getPrototypeOf(instance),
        key = '_xhManagedProperties';

    // Early out on instances after 1st...
    if (target[key]?.includes(name)) return;

    // Install the property name on the class prototype
    // Be sure to create list for *this* particular class. Clone and include inherited values.
    throwIf(
        !instance.isHoistBase,
        '@managed decorator should be applied to a subclass of HoistBase'
    );
    if (!target.hasOwnProperty(key)) {
        target[key] = [...(target[key] ?? [])];
    }
    target[key].push(name);
}

function createPersistResult(
    context: ClassAccessorDecoratorContext,
    options: PersistOptions
): ClassAccessorDecoratorResult<any, any> {
    const {name} = context;
    return {
        init(initialValue: any): any {
            throwIf(
                !this.isHoistBase,
                '@persist decorator should be applied to an instance of HoistBase'
            );

            PersistenceProvider.create({
                persistOptions: persistOptions({path: name as string}, this.persistWith, options),
                owner: this,
                target: {
                    getPersistableState: () => new PersistableState(this[name]),
                    setPersistableState: state => {
                        this[name] = state.value;
                    }
                }
            });

            return initialValue;
        }
    };
}
