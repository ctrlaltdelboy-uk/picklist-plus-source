import {
    buildOptions,
    filterOptions,
    findField,
    joinValue,
    parseFieldList,
    pickRecordTypeId,
    reduceErrors,
    sortByOptions,
    splitValue
} from 'c/picklistPlusUtils';

const OPTIONS = [
    { label: 'Golf', value: 'Golf' },
    { label: 'Tennis', value: 'Tennis' },
    { label: 'Yoga', value: 'Yoga' }
];

describe('picklistPlusUtils', () => {
    it('parses field lists with spaces, prefixes, duplicates and blanks', () => {
        expect(parseFieldList(' Interests__c, Contact.Services__c ,,interests__c; Hobbies__c ')).toEqual([
            'Interests__c',
            'Services__c',
            'Hobbies__c'
        ]);
        expect(parseFieldList(undefined)).toEqual([]);
        expect(parseFieldList('')).toEqual([]);
    });

    it('finds fields ignoring case', () => {
        const info = { fields: { Interests__c: { apiName: 'Interests__c' } } };
        expect(findField(info, 'Interests__c').apiName).toBe('Interests__c');
        expect(findField(info, 'interests__C').apiName).toBe('Interests__c');
        expect(findField(info, 'Nope__c')).toBeUndefined();
        expect(findField(undefined, 'Interests__c')).toBeUndefined();
    });

    it('splits and joins values in picklist order', () => {
        expect(splitValue('Yoga; Golf;;')).toEqual(['Yoga', 'Golf']);
        expect(splitValue(null)).toEqual([]);
        expect(splitValue(['Golf', '', null])).toEqual(['Golf']);
        expect(joinValue(['Yoga', 'Old', 'Golf'], OPTIONS)).toBe('Golf;Yoga;Old');
        expect(joinValue([], OPTIONS)).toBeNull();
        expect(sortByOptions(['B', 'A'], [])).toEqual(['B', 'A']);
    });

    it('picks the record type to read values for', () => {
        expect(pickRecordTypeId('012A', { defaultRecordTypeId: '012B' })).toBe('012A');
        expect(pickRecordTypeId(null, { defaultRecordTypeId: '012B' })).toBe('012B');
        expect(pickRecordTypeId(null, null)).toBe('012000000000000AAA');
    });

    it('builds options and applies dependent picklist rules', () => {
        const fieldValues = {
            controllerValues: { Sport: 0, Mind: 1 },
            values: [
                { label: 'Golf', value: 'Golf', validFor: [0] },
                { label: 'Chess', value: 'Chess', validFor: [1] },
                { label: 'Yoga', value: 'Yoga', validFor: [0, 1] }
            ]
        };
        expect(buildOptions(fieldValues, null, false).map((o) => o.value)).toEqual(['Golf', 'Chess', 'Yoga']);
        expect(buildOptions(fieldValues, 'Mind', true).map((o) => o.value)).toEqual(['Chess', 'Yoga']);
        expect(buildOptions(fieldValues, null, true)).toEqual([]);
        expect(buildOptions(fieldValues, 'Unknown', true)).toEqual([]);
        expect(buildOptions(undefined, null, false)).toEqual([]);
    });

    it('handles checkbox controllers', () => {
        const fieldValues = {
            controllerValues: { false: 0, true: 1 },
            values: [{ label: 'A', value: 'A', validFor: [1] }]
        };
        expect(buildOptions(fieldValues, true, true)).toEqual([{ label: 'A', value: 'A' }]);
        expect(buildOptions(fieldValues, false, true)).toEqual([]);
    });

    it('filters options by label or value', () => {
        expect(filterOptions(OPTIONS, 'ten').map((o) => o.value)).toEqual(['Tennis']);
        expect(filterOptions(OPTIONS, '  ')).toBe(OPTIONS);
        expect(filterOptions(OPTIONS, 'zzz')).toEqual([]);
    });

    it('reduces UI API errors to messages', () => {
        expect(reduceErrors({ body: { message: 'No access' } })).toEqual(['No access']);
        expect(reduceErrors([{ body: [{ message: 'A' }, { message: 'B' }] }])).toEqual(['A', 'B']);
        expect(
            reduceErrors({
                body: {
                    message: 'Top',
                    output: { errors: [{ message: 'Validation failed' }], fieldErrors: { X__c: [{ message: 'Bad value' }] } }
                }
            })
        ).toEqual(['Validation failed', 'Bad value']);
        expect(reduceErrors({ body: { message: 'Top', output: { errors: [], fieldErrors: {} } } })).toEqual(['Top']);
        expect(reduceErrors(new Error('Boom'))).toEqual(['Boom']);
        expect(reduceErrors('Plain')).toEqual(['Plain']);
        expect(reduceErrors(null)).toEqual([]);
    });
});
