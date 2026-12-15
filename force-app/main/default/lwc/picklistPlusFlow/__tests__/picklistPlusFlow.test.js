import { createElement } from 'lwc';
import PicklistPlusFlow from 'c/picklistPlusFlow';
import { getObjectInfo, getPicklistValuesByRecordType } from 'lightning/uiObjectInfoApi';

// The built-in stub drops the attribute name and value, so use one that keeps them.
jest.mock('lightning/flowSupport', () => ({
    FlowAttributeChangeEvent: class extends CustomEvent {
        constructor(attributeName, attributeValue) {
            super('lightning__flowattributechange', { detail: { attributeName, attributeValue } });
        }
    }
}));

const OBJECT_INFO = {
    apiName: 'Contact',
    label: 'Contact',
    defaultRecordTypeId: '012000000000000AAA',
    fields: {
        Interests__c: { apiName: 'Interests__c', label: 'Interests', dataType: 'MultiPicklist', inlineHelpText: 'Field help' },
        Topics__c: { apiName: 'Topics__c', label: 'Topics', dataType: 'MultiPicklist', controllerName: 'Area__c' },
        Name: { apiName: 'Name', label: 'Name', dataType: 'String' }
    }
};

const PICKLISTS = {
    picklistFieldValues: {
        Interests__c: {
            controllerValues: {},
            values: [
                { label: 'Golf', value: 'Golf', validFor: [] },
                { label: 'Tennis', value: 'Tennis', validFor: [] }
            ]
        },
        Topics__c: {
            controllerValues: { Sport: 0, Mind: 1 },
            values: [
                { label: 'Football', value: 'Football', validFor: [0] },
                { label: 'Chess', value: 'Chess', validFor: [1] }
            ]
        }
    }
};

const flush = () => Promise.resolve().then(() => Promise.resolve());
const $ = (el, sel) => el.shadowRoot.querySelector(sel);

function build(props = {}) {
    const element = createElement('c-picklist-plus-flow', { is: PicklistPlusFlow });
    const events = [];
    element.addEventListener('lightning__flowattributechange', (e) => events.push(e.detail));
    Object.assign(element, { objectName: 'Contact', fieldName: 'Interests__c' }, props);
    document.body.appendChild(element);
    return { element, events };
}

async function load() {
    getObjectInfo.emit(OBJECT_INFO);
    await flush();
    getPicklistValuesByRecordType.emit(PICKLISTS);
    await flush();
}

describe('c-picklist-plus-flow', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('asks for setup when object or field is missing', () => {
        const { element } = build({ objectName: undefined, fieldName: '' });
        expect($(element, '.problem').textContent).toContain('Set the Object API name');
        expect(element.objectName).toBeNull();
        expect(element.fieldName).toBeNull();
    });

    it('publishes the starting value on load', () => {
        const { events } = build({ value: 'Tennis;Golf' });
        expect(events).toEqual([
            { attributeName: 'value', attributeValue: 'Tennis;Golf' },
            { attributeName: 'selectedValues', attributeValue: ['Tennis', 'Golf'] },
            { attributeName: 'selectedCount', attributeValue: 2 }
        ]);
    });

    it('shows the editor with the field label, help and values', async () => {
        const { element } = build({ value: 'Golf', required: true, maxSelections: 3, fieldName: 'Contact.Interests__c' });
        expect($(element, 'lightning-spinner')).not.toBeNull();
        await load();
        expect(getPicklistValuesByRecordType.getLastConfig()).toEqual({ objectApiName: 'Contact', recordTypeId: '012000000000000AAA' });
        const editor = $(element, 'c-picklist-plus-editor');
        expect(editor.label).toBe('Interests');
        expect(editor.helpText).toBe('Field help');
        expect(editor.options.map((o) => o.value)).toEqual(['Golf', 'Tennis']);
        expect(editor.value).toEqual(['Golf']);
        expect(editor.required).toBe(true);
        expect(editor.maxSelections).toBe(3);
        expect(editor.showSelectAll).toBe(true);
    });

    it('can hide Select all and Clear', async () => {
        const { element } = build({ hideSelectAll: true });
        await load();
        expect($(element, 'c-picklist-plus-editor').showSelectAll).toBe(false);
    });

    it('uses its own label, help text and record type when given', async () => {
        const { element } = build({ label: 'Pick interests', helpText: 'Mine', recordTypeId: '012000000000009AAA' });
        await load();
        expect(getPicklistValuesByRecordType.getLastConfig().recordTypeId).toBe('012000000000009AAA');
        expect(element.recordTypeId).toBe('012000000000009AAA');
        const editor = $(element, 'c-picklist-plus-editor');
        expect(editor.label).toBe('Pick interests');
        expect(editor.helpText).toBe('Mine');
    });

    it('sends the new picks to Flow in picklist order', async () => {
        const { element, events } = build();
        await load();
        events.length = 0;
        $(element, 'c-picklist-plus-editor').dispatchEvent(new CustomEvent('change', { detail: { value: ['Tennis', 'Golf'] } }));
        expect(events).toEqual([
            { attributeName: 'value', attributeValue: 'Golf;Tennis' },
            { attributeName: 'selectedValues', attributeValue: ['Tennis', 'Golf'] },
            { attributeName: 'selectedCount', attributeValue: 2 }
        ]);
        expect(element.value).toBe('Golf;Tennis');
        expect(element.selectedCount).toBe(2);
        expect(element.selectedValues).toEqual(['Tennis', 'Golf']);
        // Output-only properties ignore what Flow passes in.
        element.selectedValues = ['X'];
        element.selectedCount = 9;
        expect(element.selectedCount).toBe(2);
    });

    it('filters dependent values when a controlling value is given', async () => {
        const { element } = build({ fieldName: 'Topics__c', controllingValue: 'Sport' });
        await load();
        expect($(element, 'c-picklist-plus-editor').options.map((o) => o.value)).toEqual(['Football']);
    });

    it('shows all dependent values when no controlling value is given', async () => {
        const { element } = build({ fieldName: 'Topics__c' });
        await load();
        expect($(element, 'c-picklist-plus-editor').options.length).toBe(2);
    });

    it('validates required and the maximum', async () => {
        const { element } = build({ required: true, maxSelections: 1 });
        await load();
        expect(element.validate()).toEqual({ isValid: false, errorMessage: 'Pick at least one value.' });
        $(element, 'c-picklist-plus-editor').dispatchEvent(new CustomEvent('change', { detail: { value: ['Golf', 'Tennis'] } }));
        expect(element.validate()).toEqual({ isValid: false, errorMessage: 'Pick no more than 1 values.' });
        $(element, 'c-picklist-plus-editor').dispatchEvent(new CustomEvent('change', { detail: { value: ['Golf'] } }));
        expect(element.validate()).toEqual({ isValid: true });
    });

    it('validates even before the editor has loaded', () => {
        const { element } = build({ required: true });
        expect(element.validate().isValid).toBe(false);
    });

    it('explains a bad field, a wrong field type and load errors', async () => {
        const { element } = build({ fieldName: 'Nope__c' });
        getObjectInfo.emit(OBJECT_INFO);
        await flush();
        expect($(element, '.problem').textContent).toBe('"Nope__c" isn\'t a field on Contact, or you don\'t have access to it.');
        element.fieldName = 'Name';
        await flush();
        expect($(element, '.problem').textContent).toBe("Name isn't a multi-select picklist field.");
        getObjectInfo.error({ message: 'Object not supported' });
        await flush();
        expect($(element, '.problem').textContent).toBe('Object not supported');
    });

    it('shows picklist load errors', async () => {
        const { element } = build();
        getObjectInfo.emit(OBJECT_INFO);
        await flush();
        getPicklistValuesByRecordType.error({ message: 'No values' });
        await flush();
        expect($(element, '.problem').textContent).toBe('No values');
    });
});
