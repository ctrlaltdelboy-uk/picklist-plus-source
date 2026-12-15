import { LightningElement, api, wire } from 'lwc';
import { getRecord, updateRecord } from 'lightning/uiRecordApi';
import { getObjectInfo, getPicklistValuesByRecordType } from 'lightning/uiObjectInfoApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { buildOptions, findField, joinValue, parseFieldList, pickRecordTypeId, reduceErrors, splitValue } from 'c/picklistPlusUtils';

/**
 * Record page component: edits one or more multi-select picklist fields on the current record.
 * Reads and saves through Lightning Data Service, so the user's object access, field-level
 * security, sharing and validation rules all apply.
 */
export default class PicklistPlus extends LightningElement {
    @api cardTitle;
    @api fieldApiNames;
    @api rowsShown = 6;
    @api maxSelections = 0;
    @api showSelectAll = false;

    _recordId = null;
    _objectApiName = null;

    objectInfo;
    record;
    picklists;
    loadError;
    drafts = {};
    saving = false;
    saveErrors = [];

    // Record pages fill these in. Store null (never undefined) so a missing value can't stall the wires.
    @api
    get recordId() {
        return this._recordId;
    }
    set recordId(value) {
        this._recordId = value ?? null;
    }

    @api
    get objectApiName() {
        return this._objectApiName;
    }
    set objectApiName(value) {
        this._objectApiName = value ?? null;
    }

    // ---- data ----

    get objectForWire() {
        return this._objectApiName || undefined;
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

    /** Qualified field names to load: each valid multi-select field plus its controlling field. Undefined until ready. */
    get recordFields() {
        if (!this.objectInfo || !this._recordId) {
            return undefined;
        }
        const names = new Set();
        this.fieldNames.forEach((name) => {
            const info = findField(this.objectInfo, name);
            if (info && info.dataType === 'MultiPicklist') {
                names.add(info.apiName);
                if (info.controllerName) {
                    names.add(info.controllerName);
                }
            }
        });
        return names.size ? [...names].map((n) => `${this.objectInfo.apiName}.${n}`) : undefined;
    }

    @wire(getRecord, { recordId: '$recordForWire', optionalFields: '$recordFields' })
    wiredRecord({ data, error }) {
        if (data) {
            this.record = data;
            this.loadError = undefined;
        } else if (error) {
            this.loadError = error;
        }
    }

    get recordForWire() {
        return this._recordId || undefined;
    }

    get recordTypeId() {
        if (!this.record || !this.objectInfo) {
            return undefined;
        }
        return pickRecordTypeId(this.record.recordTypeId, this.objectInfo);
    }

    @wire(getPicklistValuesByRecordType, { objectApiName: '$objectForWire', recordTypeId: '$recordTypeId' })
    wiredPicklists({ data, error }) {
        if (data) {
            this.picklists = data;
            this.loadError = undefined;
        } else if (error) {
            this.loadError = error;
        }
    }

    // ---- view state ----

    get fieldNames() {
        return parseFieldList(this.fieldApiNames);
    }

    get notConfigured() {
        return this.fieldNames.length === 0;
    }

    get noRecord() {
        return !this.notConfigured && !this._recordId;
    }

    get loadErrorText() {
        return this.loadError ? reduceErrors(this.loadError).join(' ') || 'Could not load this record.' : null;
    }

    get isLoading() {
        if (this.notConfigured || this.noRecord || this.loadError) {
            return false;
        }
        if (!this.objectInfo) {
            return true;
        }
        if (!this.recordFields) {
            return false; // nothing valid to load; field messages explain why
        }
        return !this.record || !this.picklists;
    }

    get fields() {
        if (!this.objectInfo || this.isLoading) {
            return [];
        }
        const objectLabel = this.objectInfo.label;
        return this.fieldNames.map((name) => {
            const info = findField(this.objectInfo, name);
            if (!info) {
                return { key: name, message: `"${name}" isn't a field on ${objectLabel}, or you don't have access to it.` };
            }
            if (info.dataType !== 'MultiPicklist') {
                return { key: info.apiName, message: `${info.label} isn't a multi-select picklist field.` };
            }
            const recordField = this.record && this.record.fields[info.apiName];
            if (!recordField) {
                return { key: info.apiName, message: `You don't have access to ${info.label}.` };
            }
            const dependent = !!info.controllerName;
            const controllerField = dependent ? this.record.fields[info.controllerName] : undefined;
            const controllerValue = controllerField ? controllerField.value : null;
            const fieldValues = this.picklists && this.picklists.picklistFieldValues[info.apiName];
            const options = buildOptions(fieldValues, controllerValue, dependent);
            const saved = splitValue(recordField.value);
            const draft = this.drafts[info.apiName];
            let helpText = info.inlineHelpText || undefined;
            if (dependent && (controllerValue === null || controllerValue === undefined || controllerValue === '')) {
                const controllerInfo = this.objectInfo.fields[info.controllerName];
                const controllerLabel = controllerInfo ? controllerInfo.label : info.controllerName;
                helpText = `Values depend on ${controllerLabel}. Set ${controllerLabel} first.`;
            }
            return {
                key: info.apiName,
                apiName: info.apiName,
                label: info.label,
                helpText,
                options,
                value: draft !== undefined ? draft : saved,
                saved,
                readOnly: !(info.updateable && this.objectInfo.updateable)
            };
        });
    }

    get title() {
        if (this.cardTitle) {
            return this.cardTitle;
        }
        const fields = this.fields.filter((f) => f.label);
        return fields.length === 1 ? fields[0].label : 'Multi-select fields';
    }

    get dirtyFields() {
        return this.fields.filter((f) => f.apiName && !f.readOnly && this.drafts[f.apiName] !== undefined && !sameValues(f.value, f.saved));
    }

    get isDirty() {
        return this.dirtyFields.length > 0;
    }

    get saveDisabled() {
        return this.saving;
    }

    get saveErrorText() {
        return this.saveErrors.length ? this.saveErrors.join(' ') : null;
    }

    // ---- actions ----

    handleChange(event) {
        const apiName = event.target.dataset.field;
        this.drafts = { ...this.drafts, [apiName]: event.detail.value };
        this.saveErrors = [];
    }

    handleCancel() {
        this.drafts = {};
        this.saveErrors = [];
    }

    async handleSave() {
        const dirty = this.dirtyFields;
        if (!dirty.length) {
            this.drafts = {};
            return;
        }
        const max = parseInt(this.maxSelections, 10);
        const overLimit = max > 0 ? dirty.filter((f) => f.value.length > max) : [];
        if (overLimit.length) {
            this.saveErrors = overLimit.map(
                (f) => `${f.label} can have up to ${max} ${max === 1 ? 'value' : 'values'}. Remove some to save.`
            );
            return;
        }
        const fields = { Id: this._recordId };
        dirty.forEach((f) => {
            fields[f.apiName] = joinValue(f.value, f.options);
        });
        this.saving = true;
        this.saveErrors = [];
        try {
            await updateRecord({ fields });
            this.drafts = {};
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Saved',
                    message: dirty.length === 1 ? `${dirty[0].label} updated.` : `${dirty.length} fields updated.`,
                    variant: 'success'
                })
            );
        } catch (error) {
            this.saveErrors = reduceErrors(error);
            if (!this.saveErrors.length) {
                this.saveErrors = ['Could not save. Please try again.'];
            }
        } finally {
            this.saving = false;
        }
    }
}

function sameValues(a, b) {
    if (a.length !== b.length) {
        return false;
    }
    const set = new Set(b);
    return a.every((v) => set.has(v));
}
