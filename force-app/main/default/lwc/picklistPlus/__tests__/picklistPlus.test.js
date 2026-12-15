import { createElement } from 'lwc';
import PicklistPlus from 'c/picklistPlus';
import { getRecord, updateRecord } from 'lightning/uiRecordApi';
import { getObjectInfo, getPicklistValuesByRecordType } from 'lightning/uiObjectInfoApi';

const OBJECT_INFO = {
    apiName: 'Contact',
    label: 'Contact',
    updateable: true,
    defaultRecordTypeId: '012000000000000AAA',
    fields: {
        Interests__c: {
            apiName: 'Interests__c',
            label: 'Interests',
            dataType: 'MultiPicklist',
            updateable: true,
            inlineHelpText: 'What they like'
        },
        Services__c: { apiName: 'Services__c', label: 'Services', dataType: 'MultiPicklist', updateable: false },
        Topics__c: { apiName: 'Topics__c', label: 'Topics', dataType: 'MultiPicklist', updateable: true, controllerName: 'Area__c' },
        Area__c: { apiName: 'Area__c', label: 'Area', dataType: 'Picklist', updateable: true },
        Name: { apiName: 'Name', label: 'Name', dataType: 'String', updateable: true }
    }
};

const PICKLISTS = {
    picklistFieldValues: {
        Interests__c: {
            controllerValues: {},
            values: [
                { label: 'Golf', value: 'Golf', validFor: [] },
                { label: 'Tennis', value: 'Tennis', validFor: [] },
                { label: 'Yoga', value: 'Yoga', validFor: [] }
            ]
        },
        Services__c: { controllerValues: {}, values: [{ label: 'Audit', value: 'Audit', validFor: [] }] },
        Topics__c: {
            controllerValues: { Sport: 0, Mind: 1 },
            values: [
                { label: 'Football', value: 'Football', validFor: [0] },
                { label: 'Chess', value: 'Chess', validFor: [1] }
            ]
        }
    }
};

function record(values = {}, recordTypeId = null) {
    const fields = {};
    Object.entries({ Interests__c: 'Golf', Services__c: 'Audit', Topics__c: null, Area__c: 'Mind', ...values }).forEach(([k, v]) => {
        if (v !== undefined) fields[k] = { value: v, displayValue: null };
    });
    return { id: '003000000000001AAA', apiName: 'Contact', recordTypeId, fields };
}

const flush = () => Promise.resolve().then(() => Promise.resolve());

function build(props = {}) {
    const element = createElement('c-picklist-plus', { is: PicklistPlus });
    Object.assign(element, { recordId: '003000000000001AAA', objectApiName: 'Contact', fieldApiNames: 'Interests__c' }, props);
    document.body.appendChild(element);
    return element;
}

async function load(element, rec = record()) {
    getObjectInfo.emit(OBJECT_INFO);
    await flush();
    getRecord.emit(rec);
    await flush();
    getPicklistValuesByRecordType.emit(PICKLISTS);
    await flush();
}

const $ = (el, sel) => el.shadowRoot.querySelector(sel);
const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];

function change(editor, value) {
    editor.dispatchEvent(new CustomEvent('change', { detail: { value } }));
}

describe('c-picklist-plus', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
        jest.clearAllMocks();
    });

    it('asks for setup when no fields are set', () => {
        const element = build({ fieldApiNames: undefined });
        expect($(element, '.not-configured')).not.toBeNull();
    });

    it('asks for a record in App Builder preview', () => {
        const element = build({ recordId: undefined });
        expect(element.recordId).toBeNull();
        expect($(element, '.no-record')).not.toBeNull();
    });

    it('never gives a wire an undefined object name, even when it is unset', () => {
        const element = build({ objectApiName: undefined });
        expect(element.objectApiName).toBeNull();
        expect($(element, 'lightning-spinner')).not.toBeNull();
    });

    it('shows a spinner, then the editor with the record values and options', async () => {
        const element = build();
        expect($(element, 'lightning-spinner')).not.toBeNull();
        await load(element);
        expect(getRecord.getLastConfig().optionalFields).toEqual(['Contact.Interests__c']);
        expect(getPicklistValuesByRecordType.getLastConfig().recordTypeId).toBe('012000000000000AAA');
        const editor = $(element, 'c-picklist-plus-editor');
        expect(editor.label).toBe('Interests');
        expect(editor.helpText).toBe('What they like');
        expect(editor.value).toEqual(['Golf']);
        expect(editor.options.map((o) => o.value)).toEqual(['Golf', 'Tennis', 'Yoga']);
        expect(editor.readOnly).toBe(false);
        expect($(element, 'lightning-card').title).toBe('Interests');
        expect($(element, '.save')).toBeNull();
    });

    it('uses the record type of the record', async () => {
        const element = build();
        await load(element, record({}, '012000000000009AAA'));
        expect(getPicklistValuesByRecordType.getLastConfig().recordTypeId).toBe('012000000000009AAA');
    });

    it('saves changed values in picklist order and shows a toast', async () => {
        const element = build({ cardTitle: 'Edit interests' });
        const toasts = [];
        element.addEventListener('lightning__showtoast', (e) => toasts.push(e.detail));
        await load(element);
        expect($(element, 'lightning-card').title).toBe('Edit interests');
        change($(element, 'c-picklist-plus-editor'), ['Yoga', 'Golf']);
        await flush();
        $(element, '.save').click();
        await flush();
        expect(updateRecord).toHaveBeenCalledWith({ fields: { Id: '003000000000001AAA', Interests__c: 'Golf;Yoga' } });
        expect(toasts[0].variant).toBe('success');
        expect(toasts[0].message).toBe('Interests updated.');
        expect($(element, '.save')).toBeNull();
    });

    it('saves an empty field as null', async () => {
        const element = build();
        await load(element);
        change($(element, 'c-picklist-plus-editor'), []);
        await flush();
        $(element, '.save').click();
        await flush();
        expect(updateRecord.mock.calls[0][0].fields.Interests__c).toBeNull();
    });

    it('hides Save when the picks are changed back', async () => {
        const element = build();
        await load(element);
        const editor = $(element, 'c-picklist-plus-editor');
        change(editor, ['Golf', 'Tennis']);
        await flush();
        expect($(element, '.save')).not.toBeNull();
        change(editor, ['Golf']);
        await flush();
        expect($(element, '.save')).toBeNull();
    });

    it('cancel puts back the saved values', async () => {
        const element = build();
        await load(element);
        change($(element, 'c-picklist-plus-editor'), ['Tennis']);
        await flush();
        $(element, '.cancel').click();
        await flush();
        expect($(element, 'c-picklist-plus-editor').value).toEqual(['Golf']);
        expect($(element, '.save')).toBeNull();
    });

    it('shows Salesforce errors when the save fails', async () => {
        updateRecord.mockRejectedValueOnce({
            body: { message: 'x', output: { errors: [{ message: 'Insufficient access rights on cross-reference id' }], fieldErrors: {} } }
        });
        const element = build();
        await load(element);
        change($(element, 'c-picklist-plus-editor'), ['Tennis']);
        await flush();
        $(element, '.save').click();
        await flush();
        await flush();
        expect($(element, '.save-error').textContent).toBe('Insufficient access rights on cross-reference id');
        expect($(element, '.save')).not.toBeNull();
    });

    it('shows a general message when a failed save gives no details', async () => {
        updateRecord.mockRejectedValueOnce({});
        const element = build();
        await load(element);
        change($(element, 'c-picklist-plus-editor'), ['Tennis']);
        await flush();
        $(element, '.save').click();
        await flush();
        await flush();
        expect($(element, '.save-error').textContent).toBe('Could not save. Please try again.');
    });

    it('edits several fields at once and is read-only without edit access', async () => {
        const element = build({ fieldApiNames: 'Interests__c, Services__c' });
        await load(element);
        expect(getRecord.getLastConfig().optionalFields).toEqual(['Contact.Interests__c', 'Contact.Services__c']);
        const editors = $$(element, 'c-picklist-plus-editor');
        expect(editors.length).toBe(2);
        expect(editors[1].readOnly).toBe(true);
        expect($(element, 'lightning-card').title).toBe('Multi-select fields');
        change(editors[0], ['Tennis']);
        await flush();
        $(element, '.save').click();
        await flush();
        expect(updateRecord.mock.calls[0][0].fields).toEqual({ Id: '003000000000001AAA', Interests__c: 'Tennis' });
    });

    it('is read-only when the object is not editable', async () => {
        const element = build();
        getObjectInfo.emit({ ...OBJECT_INFO, updateable: false });
        await flush();
        getRecord.emit(record());
        getPicklistValuesByRecordType.emit(PICKLISTS);
        await flush();
        expect($(element, 'c-picklist-plus-editor').readOnly).toBe(true);
    });

    it('limits dependent values to the controlling value and loads the controller', async () => {
        const element = build({ fieldApiNames: 'Topics__c' });
        await load(element);
        expect(getRecord.getLastConfig().optionalFields).toEqual(['Contact.Topics__c', 'Contact.Area__c']);
        const editor = $(element, 'c-picklist-plus-editor');
        expect(editor.options.map((o) => o.value)).toEqual(['Chess']);
        expect(editor.helpText).toBeUndefined();
    });

    it('explains when the controlling field is empty', async () => {
        const element = build({ fieldApiNames: 'Topics__c' });
        await load(element, record({ Area__c: null }));
        const editor = $(element, 'c-picklist-plus-editor');
        expect(editor.options).toEqual([]);
        expect(editor.helpText).toBe('Values depend on Area. Set Area first.');
    });

    it('explains bad field names and field types', async () => {
        const element = build({ fieldApiNames: 'Nope__c, Name, Interests__c' });
        await load(element);
        const messages = $$(element, '.field-message').map((n) => n.textContent);
        expect(messages).toEqual([
            '"Nope__c" isn\'t a field on Contact, or you don\'t have access to it.',
            "Name isn't a multi-select picklist field."
        ]);
        expect($$(element, 'c-picklist-plus-editor').length).toBe(1);
    });

    it('explains when nothing valid is set (no spinner forever)', async () => {
        const element = build({ fieldApiNames: 'Name' });
        getObjectInfo.emit(OBJECT_INFO);
        await flush();
        expect($(element, 'lightning-spinner')).toBeNull();
        expect($(element, '.field-message').textContent).toBe("Name isn't a multi-select picklist field.");
    });

    it('explains when the record holds no value for the field (no read access)', async () => {
        const element = build();
        await load(element, record({ Interests__c: undefined }));
        expect($(element, '.field-message').textContent).toBe("You don't have access to Interests.");
    });

    it('shows load errors', async () => {
        const element = build();
        getObjectInfo.error({ message: 'Object not supported' });
        await flush();
        expect($(element, '.load-error').textContent).toBe('Object not supported');
    });

    it('shows record and picklist load errors', async () => {
        const element = build();
        getObjectInfo.emit(OBJECT_INFO);
        await flush();
        getRecord.error({ message: 'Record not found' });
        await flush();
        expect($(element, '.load-error').textContent).toBe('Record not found');
        getRecord.emit(record());
        await flush();
        getPicklistValuesByRecordType.error({ message: 'No picklists' });
        await flush();
        expect($(element, '.load-error').textContent).toBe('No picklists');
    });

    it('will not save a field that is over the maximum', async () => {
        const element = build({ maxSelections: 1 });
        await load(element, record({ Interests__c: 'Golf;Tennis;Yoga' }));
        change($(element, 'c-picklist-plus-editor'), ['Golf', 'Tennis']);
        await flush();
        $(element, '.save').click();
        await flush();
        expect(updateRecord).not.toHaveBeenCalled();
        expect($(element, '.save-error').textContent).toBe('Interests can have up to 1 value. Remove some to save.');
        change($(element, 'c-picklist-plus-editor'), ['Golf']);
        await flush();
        $(element, '.save').click();
        await flush();
        expect(updateRecord).toHaveBeenCalled();
    });

    it('does nothing when Save is clicked with no real change', async () => {
        const element = build();
        await load(element);
        const editor = $(element, 'c-picklist-plus-editor');
        change(editor, ['Golf', 'Tennis']);
        await flush();
        const save = $(element, '.save');
        change(editor, ['Golf']);
        save.click();
        await flush();
        expect(updateRecord).not.toHaveBeenCalled();
    });
});
