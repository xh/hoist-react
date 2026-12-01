/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {parseFieldValue} from '@xh/hoist/data';
import type {BaseFilterFieldSpecConfig} from '@xh/hoist/data/filter/BaseFilterFieldSpec';
import {BaseFilterFieldSpec} from '@xh/hoist/data/filter/BaseFilterFieldSpec';
import type {FieldFilterOperator} from '@xh/hoist/data/filter/Types';
import {fmtDate, parseNumber} from '@xh/hoist/format';
import {stripTags, throwIf} from '@xh/hoist/utils/js';
import {renderToStaticMarkup} from '@xh/hoist/utils/react';
import {isFunction} from 'lodash';
import type {ReactNode} from 'react';
import {isValidElement} from 'react';

export interface FilterChooserFieldSpecConfig extends BaseFilterFieldSpecConfig {
    /**
     * Function to produce a suitably formatted string for display to the user
     * for any given field value.
     */
    valueRenderer?: FilterChooserValueRenderer;

    /**
     * Function to parse user's input from a FilterChooser control into a typed data value for
     * use in filtering comparisons.
     */
    valueParser?: FilterChooserValueParser;

    /** Sample / representative value displayed by `FilterChooser` components to aid usability. */
    example?: string;
}

/**
 * Filter field specification class for the typeahead `FilterChooser` component. Manages additional
 * configuration related to data values available for suggestion.
 *
 * Apps should NOT instantiate this class directly. Instead see {@link FilterChooserModel.fieldSpecs}
 * for the relevant config to set these options.
 */
export class FilterChooserFieldSpec extends BaseFilterFieldSpec {
    valueRenderer: FilterChooserValueRenderer;
    valueParser: FilterChooserValueParser;
    example: string;

    private valuesUpdated: number;

    /** @internal */
    constructor({valueRenderer, valueParser, example, ...rest}: FilterChooserFieldSpecConfig) {
        super(rest);

        this.valueRenderer = valueRenderer;
        this.valueParser = this.parseValueParser(valueParser);
        this.example = this.parseExample(example);

        //  Ensure we have values, or can load them for forceSelection
        throwIf(
            this.forceSelection && !this.values && !(this.enableValues && this.sourceField),
            `Must provide lookup values for field '${this.field}', or set forceSelection to false.`
        );

        throwIf(
            !this.valueParser && this.fieldType === 'date',
            "Must provide an appropriate valueParser arg for fields with type 'date'"
        );
    }

    renderValue(value: any, op: FieldFilterOperator) {
        let ret;
        if (isFunction(this.valueRenderer)) {
            ret = this.valueRenderer(value, op);
            if (isValidElement(ret)) {
                // Prevents [object Object] rendering
                ret = renderToStaticMarkup(ret);
            }
        } else if (this.isDateBasedFieldType) {
            ret = fmtDate(value);
        } else {
            ret = value?.toString();
        }
        return stripTags(ret);
    }

    parseValue(value: any, op: FieldFilterOperator) {
        try {
            if (isFunction(this.valueParser)) {
                return this.valueParser(value, op);
            }

            const fieldType = this.fieldType === 'tags' ? 'string' : this.fieldType;
            return parseFieldValue(value, fieldType, undefined);
        } catch (e) {
            return undefined;
        }
    }

    //------------------------
    // Implementation
    //------------------------
    parseExample(example) {
        if (example) return example;
        if (this.isBoolFieldType) return 'true | false';
        if (this.isDateBasedFieldType) return 'YYYY-MM-DD';
        if (this.isNumericFieldType) return this.renderValue(1234, '=');
        return 'value';
    }

    parseValueParser(valueParser: FilterChooserValueParser): FilterChooserValueParser {
        // Default numeric parser
        if (!valueParser && (this.fieldType === 'int' || this.fieldType === 'number')) {
            return input => parseNumber(input);
        }
        return valueParser;
    }

    /** Reload values from the source, only if it has changed since the last load. */
    loadValuesFromSource() {
        const {source, sourceField} = this;
        if (!sourceField || (this.values && this.valuesUpdated === source.lastUpdated)) return;

        this.values = source.getValuesForFieldFilter(this.field);
        this.valuesUpdated = source.lastUpdated;
    }
}

type FilterChooserValueRenderer = (value: any, op: FieldFilterOperator) => ReactNode;

type FilterChooserValueParser = (input: string, op: FieldFilterOperator) => any;
