import { LightningElement, api, wire } from 'lwc';
import { getObjectInfo, getPicklistValuesByRecordType } from 'lightning/uiObjectInfoApi';
import { FlowAttributeChangeEvent } from 'lightning/flowSupport';
import { buildOptions, findField, joinValue, parseFieldList, pickRecordTypeId, reduceErrors, splitValue } from 'c/picklistPlusUtils';

/**
 * Flow screen component: the Picklist Plus editor for any multi-select picklist field.
 * It doesn't save anything itself - the Flow decides what to do with the output.
 */
export default class PicklistPlusFlow extends LightningElement {
    @api label;
    @api helpText;
    @api required = false;
    @api readOnly = false;
    @api maxSelections = 0;
    @api rowsShown = 6;
    @api hideSelectAll = false;
    @api controllingValue;

    _objectName = null;
    _fieldName = null;
    _recordTypeId = null;
    _value = [];
    objectInfo;
    picklists;
    loadError;

    @api
    get objectName() {
        return this._objectName;
    }
    set objectName(v) {
        this._objectName = v ? String(v).trim() : null;
    }

    @api
    get fieldName() {
        return this._fieldName;
    }
    set fieldName(v) {
        this._fieldName = parseFieldList(v)[0] || null;
    }

    @api
    get recordTypeId() {
        return this._recordTypeId;
    }
    set recordTypeId(v) {
        this._recordTypeId = v || null;
    }

    /** The picks as a semicolon-separated string (input and output). */
    @api
    get value() {
        return joinValue(this._value, this.options);
    }
    set value(v) {
        this._value = splitValue(v);
    }

    /** Output only: the picks as a text collection. */
    @api
    get selectedValues() {
        return [...this._value];
    }
    set selectedValues(v) {
        // Output only: ignore anything Flow passes in.
    }

    /** Output only: how many values are picked. */
    @api
    get selectedCount() {
        return this._value.length;
    }
    set selectedCount(v) {
        // Output only: ignore anything Flow passes in.
    }

    // ---- data ----

    get objectForWire() {
        return this._objectName && this._fieldName ? this._objectName : undefined;
    }

    @wire(getObjectInfo, { objectApiName: '$objectForWire' })
    wiredObjectInfo({ data, error }) {
        if (data) {
            this.objectInfo = data;
            this.loadError = undefined;
        } else if (error) {
            this.loadError = error;
        }
    }

    get recordTypeForWire() {
        return this.objectInfo ? pickRecordTypeId(this._recordTypeId, this.objectInfo) : undefined;
    }

    @wire(getPicklistValuesByRecordType, { objectApiName: '$objectForWire', recordTypeId: '$recordTypeForWire' })
    wiredPicklists({ data, error }) {
        if (data) {
            this.picklists = data;
            this.loadError = undefined;
        } else if (error) {
            this.loadError = error;
        }
    }

    // ---- view state ----

    get notConfigured() {
        return !this._objectName || !this._fieldName;
    }

    get fieldInfo() {
        return findField(this.objectInfo, this._fieldName);
    }

    get problem() {
        if (this.notConfigured) {
            return 'Set the Object API name and Field API name for this component.';
        }
        if (this.loadError) {
            return reduceErrors(this.loadError).join(' ') || 'Could not load the field.';
        }
        if (this.objectInfo) {
            const info = this.fieldInfo;
            if (!info) {
                return `"${this._fieldName}" isn't a field on ${this.objectInfo.label}, or you don't have access to it.`;
            }
            if (info.dataType !== 'MultiPicklist') {
                return `${info.label} isn't a multi-select picklist field.`;
            }
        }
        return null;
    }

    get isLoading() {
        return !this.problem && (!this.objectInfo || !this.picklists);
    }

    get isReady() {
        return !this.problem && !this.isLoading;
    }

    get options() {
        const info = this.fieldInfo;
        if (!info || !this.picklists) {
            return [];
        }
        const dependent = !!info.controllerName && this.controllingValue !== undefined && this.controllingValue !== null;
        return buildOptions(this.picklists.picklistFieldValues[info.apiName], this.controllingValue, dependent);
    }

    get editorLabel() {
        return this.label || (this.fieldInfo ? this.fieldInfo.label : '');
    }

    get editorHelpText() {
        return this.helpText || (this.fieldInfo ? this.fieldInfo.inlineHelpText : undefined) || undefined;
    }

    get showSelectAll() {
        return !this.hideSelectAll;
    }

    get editorValue() {
        return this._value;
    }

    // ---- Flow ----

    connectedCallback() {
        // Publish the starting picks so the outputs are set even if the user changes nothing.
        this.publish();
    }

    handleChange(event) {
        this._value = event.detail.value;
        this.publish();
    }

    publish() {
        this.dispatchEvent(new FlowAttributeChangeEvent('value', this.value));
        this.dispatchEvent(new FlowAttributeChangeEvent('selectedValues', [...this._value]));
        this.dispatchEvent(new FlowAttributeChangeEvent('selectedCount', this._value.length));
    }

    /** Called by Flow when the user clicks Next or Finish. */
    @api
    validate() {
        let errorMessage;
        const max = parseInt(this.maxSelections, 10);
        if (this.required && this._value.length === 0) {
            errorMessage = 'Pick at least one value.';
        } else if (max > 0 && this._value.length > max) {
            errorMessage = `Pick no more than ${max} values.`;
        }
        const editor = this.template.querySelector('c-picklist-plus-editor');
        if (editor) {
            editor.setError(errorMessage);
        }
        return errorMessage ? { isValid: false, errorMessage } : { isValid: true };
    }
}
