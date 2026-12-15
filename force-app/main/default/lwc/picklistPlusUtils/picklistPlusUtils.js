// Shared helpers for the Picklist Plus components. No data access here - just plain functions.

const MASTER_RECORD_TYPE_ID = '012000000000000AAA';

/**
 * Turns "Interests__c, Contact.Services__c" into ['Interests__c', 'Services__c'].
 * Drops blanks, a leading "Object." prefix and duplicates.
 */
export function parseFieldList(text) {
    if (!text) {
        return [];
    }
    const seen = new Set();
    const result = [];
    String(text)
        .split(/[,;\s]+/)
        .map((part) => part.trim())
        .filter((part) => part.length > 0)
        .forEach((part) => {
            const name = part.includes('.') ? part.substring(part.lastIndexOf('.') + 1) : part;
            const key = name.toLowerCase();
            if (name && !seen.has(key)) {
                seen.add(key);
                result.push(name);
            }
        });
    return result;
}

/** Finds a field in objectInfo.fields ignoring case. Returns the field info or undefined. */
export function findField(objectInfo, fieldName) {
    if (!objectInfo || !objectInfo.fields || !fieldName) {
        return undefined;
    }
    if (objectInfo.fields[fieldName]) {
        return objectInfo.fields[fieldName];
    }
    const lower = fieldName.toLowerCase();
    const key = Object.keys(objectInfo.fields).find((k) => k.toLowerCase() === lower);
    return key ? objectInfo.fields[key] : undefined;
}

/** "a;b;;c" -> ['a', 'b', 'c'] */
export function splitValue(value) {
    if (Array.isArray(value)) {
        return value.filter((v) => v !== null && v !== undefined && v !== '');
    }
    if (value === null || value === undefined || value === '') {
        return [];
    }
    return String(value)
        .split(';')
        .map((v) => v.trim())
        .filter((v) => v.length > 0);
}

/** Puts values in picklist order (values not in the list go last, in their own order) and joins with ";". */
export function joinValue(values, options) {
    const ordered = sortByOptions(values, options);
    return ordered.length ? ordered.join(';') : null;
}

export function sortByOptions(values, options) {
    const order = new Map((options || []).map((o, i) => [o.value, i]));
    return [...(values || [])]
        .map((v, i) => ({ v, i, rank: order.has(v) ? order.get(v) : Number.MAX_SAFE_INTEGER }))
        .sort((a, b) => a.rank - b.rank || a.i - b.i)
        .map((x) => x.v);
}

/** The record type to read picklist values for: the record's own, else the object's default, else master. */
export function pickRecordTypeId(recordTypeId, objectInfo) {
    return recordTypeId || (objectInfo && objectInfo.defaultRecordTypeId) || MASTER_RECORD_TYPE_ID;
}

/**
 * Builds [{ label, value }] for one field from a getPicklistValuesByRecordType result.
 * If the field is dependent, only values valid for the controlling value are kept.
 * controllerValue: the controlling field's value (string, or boolean for a checkbox). null = nothing chosen.
 */
export function buildOptions(fieldValues, controllerValue, isDependent) {
    if (!fieldValues || !Array.isArray(fieldValues.values)) {
        return [];
    }
    let values = fieldValues.values;
    if (isDependent) {
        const map = fieldValues.controllerValues || {};
        const key = controllerValue === null || controllerValue === undefined ? undefined : String(controllerValue);
        const index = key === undefined ? undefined : map[key];
        values = index === undefined ? [] : values.filter((v) => Array.isArray(v.validFor) && v.validFor.includes(index));
    }
    return values.map((v) => ({ label: v.label, value: v.value }));
}

/** Case-insensitive "contains" filter on the option label and value. */
export function filterOptions(options, searchText) {
    const term = (searchText || '').trim().toLowerCase();
    if (!term) {
        return options;
    }
    return options.filter((o) => o.label.toLowerCase().includes(term) || o.value.toLowerCase().includes(term));
}

/** Pulls readable messages out of an LDS / UI API error (or a list of them). */
export function reduceErrors(errors) {
    const list = Array.isArray(errors) ? errors : [errors];
    const messages = [];
    list.filter((e) => !!e).forEach((error) => {
        const body = error.body;
        if (Array.isArray(body)) {
            body.forEach((b) => b && b.message && messages.push(b.message));
        } else if (body && body.output) {
            (body.output.errors || []).forEach((e) => e.message && messages.push(e.message));
            Object.values(body.output.fieldErrors || {}).forEach((fieldErrors) =>
                fieldErrors.forEach((e) => e.message && messages.push(e.message))
            );
            if (!messages.length && body.message) {
                messages.push(body.message);
            }
        } else if (body && body.message) {
            messages.push(body.message);
        } else if (typeof error.message === 'string') {
            messages.push(error.message);
        } else if (typeof error === 'string') {
            messages.push(error);
        }
    });
    return [...new Set(messages)];
}
