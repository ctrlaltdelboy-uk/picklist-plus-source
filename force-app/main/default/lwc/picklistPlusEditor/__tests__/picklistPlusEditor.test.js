import { createElement } from 'lwc';
import PicklistPlusEditor from 'c/picklistPlusEditor';

const OPTIONS = [
    { label: 'Golf', value: 'Golf' },
    { label: 'Tennis', value: 'Tennis' },
    { label: 'Table tennis with a very long name that should never be cut off', value: 'Table_Tennis' },
    { label: 'Yoga', value: 'Yoga' }
];

const flush = () => Promise.resolve().then(() => Promise.resolve());

function build(props = {}) {
    const element = createElement('c-picklist-plus-editor', { is: PicklistPlusEditor });
    Object.assign(element, { label: 'Interests', options: OPTIONS, value: [], showSelectAll: true }, props);
    const changes = [];
    element.addEventListener('change', (e) => changes.push(e.detail.value));
    document.body.appendChild(element);
    return { element, changes };
}

const $ = (el, sel) => el.shadowRoot.querySelector(sel);
const $$ = (el, sel) => [...el.shadowRoot.querySelectorAll(sel)];
const optionLabels = (el) => $$(el, '.option-label').map((n) => n.textContent);
const pillLabels = (el) => $$(el, '.pill-label').map((n) => n.textContent);

function key(el, keyName) {
    const event = new KeyboardEvent('keydown', { key: keyName, bubbles: true, cancelable: true });
    $(el, 'input.search').dispatchEvent(event);
    return event;
}

function type(el, text) {
    const input = $(el, 'input.search');
    input.value = text;
    input.dispatchEvent(new CustomEvent('input'));
}

describe('c-picklist-plus-editor', () => {
    afterEach(() => {
        while (document.body.firstChild) {
            document.body.removeChild(document.body.firstChild);
        }
    });

    it('shows every value in full and the selected ones as pills', () => {
        const { element } = build({ value: 'Yoga;Golf' });
        expect(optionLabels(element)).toEqual(OPTIONS.map((o) => o.label));
        expect(pillLabels(element)).toEqual(['Golf', 'Yoga']);
        const selected = $$(element, '[role="option"]').map((n) => n.getAttribute('aria-selected'));
        expect(selected).toEqual(['true', 'false', 'false', 'true']);
        expect($(element, '.count').textContent).toBe('2 of 4 selected');
        expect($(element, '.field-label').textContent).toBe('Interests');
    });

    it('keeps other picks when a value is clicked', async () => {
        const { element, changes } = build({ value: ['Golf'] });
        $$(element, '[role="option"]')[1].click();
        await flush();
        expect(changes.pop()).toEqual(['Golf', 'Tennis']);
        expect(pillLabels(element)).toEqual(['Golf', 'Tennis']);
        // Clicking again removes just that one.
        $$(element, '[role="option"]')[1].click();
        await flush();
        expect(changes.pop()).toEqual(['Golf']);
    });

    it('stops the mousedown so focus stays in the search box', () => {
        const { element } = build();
        const event = new CustomEvent('mousedown', { cancelable: true });
        $$(element, '[role="option"]')[0].dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
    });

    it('filters as you type and picks the first match with Enter', async () => {
        const { element, changes } = build();
        type(element, 'TEN');
        await flush();
        expect(optionLabels(element)).toEqual(['Tennis', 'Table tennis with a very long name that should never be cut off']);
        expect($(element, 'input.search').getAttribute('aria-activedescendant')).toBeTruthy();
        expect($$(element, '[role="option"]')[0].className).toContain('slds-has-focus');
        const event = key(element, 'Enter');
        await flush();
        expect(event.defaultPrevented).toBe(true);
        expect(changes.pop()).toEqual(['Tennis']);
    });

    it('moves with the arrow keys and toggles with Enter', async () => {
        const { element, changes } = build();
        key(element, 'ArrowDown');
        await flush();
        key(element, 'ArrowDown');
        await flush();
        key(element, 'ArrowDown');
        await flush();
        key(element, 'ArrowUp');
        await flush();
        expect($$(element, '[role="option"]')[1].className).toContain('slds-has-focus');
        key(element, 'Enter');
        await flush();
        expect(changes.pop()).toEqual(['Tennis']);
        // The highlight stays put after the pick, so Enter again removes it.
        key(element, 'Enter');
        await flush();
        expect(changes.pop()).toEqual([]);
        // ArrowDown stops at the last option, ArrowUp at the first.
        for (let i = 0; i < 6; i++) key(element, 'ArrowDown');
        await flush();
        expect($$(element, '[role="option"]')[3].className).toContain('slds-has-focus');
        for (let i = 0; i < 6; i++) key(element, 'ArrowUp');
        await flush();
        expect($$(element, '[role="option"]')[0].className).toContain('slds-has-focus');
    });

    it('picks the only match with Enter even with no highlight, and ignores Enter with no match', async () => {
        const { element, changes } = build();
        key(element, 'Enter');
        await flush();
        expect(changes).toEqual([]);
        type(element, 'yoga');
        await flush();
        key(element, 'Enter');
        await flush();
        expect(changes.pop()).toEqual(['Yoga']);
    });

    it('removes the last pill with Backspace when the search box is empty', async () => {
        const { element, changes } = build({ value: 'Golf;Yoga' });
        const event = key(element, 'Backspace');
        await flush();
        expect(event.defaultPrevented).toBe(true);
        expect(changes.pop()).toEqual(['Golf']);
        type(element, 'g');
        await flush();
        const typing = key(element, 'Backspace');
        expect(typing.defaultPrevented).toBe(false);
        expect(changes).toEqual([]);
    });

    it('clears the search with Escape', async () => {
        const { element } = build();
        type(element, 'golf');
        await flush();
        expect(optionLabels(element)).toEqual(['Golf']);
        const event = key(element, 'Escape');
        await flush();
        expect(event.defaultPrevented).toBe(true);
        expect(optionLabels(element).length).toBe(4);
        expect($(element, 'input.search').value).toBe('');
        // Escape with an empty search is left alone (so a modal can close).
        expect(key(element, 'Escape').defaultPrevented).toBe(false);
    });

    it('says when nothing matches', async () => {
        const { element } = build();
        type(element, 'zzz');
        await flush();
        expect($(element, '.no-matches').textContent).toBe('No values match "zzz".');
    });

    it('removes a value from its pill', async () => {
        const { element, changes } = build({ value: 'Golf;Tennis' });
        const remove = $$(element, '.pill-remove');
        expect(remove[0].alternativeText).toBe('Remove Golf');
        remove[0].click();
        await flush();
        expect(changes.pop()).toEqual(['Tennis']);
    });

    it('selects all shown values and clears', async () => {
        const { element, changes } = build({ value: 'Yoga' });
        type(element, 'ten');
        await flush();
        expect($(element, '.select-all').label).toBe('Select shown');
        $(element, '.select-all').click();
        await flush();
        expect(changes.pop()).toEqual(['Tennis', 'Table_Tennis', 'Yoga']);
        $(element, '.clear-all').click();
        await flush();
        expect(changes.pop()).toEqual([]);
        expect($(element, '.clear-all').disabled).toBe(true);
    });

    it('hides Select all and Clear when turned off', () => {
        const { element } = build({ showSelectAll: false });
        expect($(element, '.select-all')).toBeNull();
    });

    it('enforces the maximum number of selections', async () => {
        const { element, changes } = build({ value: 'Golf', maxSelections: 2 });
        expect($(element, '.count').textContent).toBe('1 of 4 selected (up to 2)');
        $(element, '.select-all').click();
        await flush();
        expect(changes.pop()).toEqual(['Golf', 'Tennis']);
        expect($(element, '.limit-text').textContent).toContain('up to 2');
        const options = $$(element, '[role="option"]');
        expect(options[2].getAttribute('aria-disabled')).toBe('true');
        options[2].click();
        await flush();
        expect(changes).toEqual([]);
        expect($(element, '.select-all').disabled).toBe(true);
    });

    it('treats a zero, blank or bad limit and row count as defaults', () => {
        const { element } = build({ maxSelections: 'x', rowsShown: 0 });
        expect(element.maxSelections).toBe(0);
        expect(element.rowsShown).toBe(6);
        expect($(element, '.option-box').style.maxHeight).toBe('13.5rem');
        element.rowsShown = 3;
        expect(element.rowsShown).toBe(3);
    });

    it('keeps values that are no longer in the list, marked as such', () => {
        const { element } = build({ value: 'Squash;Golf' });
        expect(pillLabels(element)).toEqual(['Golf', 'Squash (not in list)']);
        expect($$(element, '.pill')[1].className).toContain('pill-unknown');
        expect(element.value).toEqual(['Squash', 'Golf']);
    });

    it('is read-only when asked: no search, no remove buttons', () => {
        const { element } = build({ value: 'Golf', readOnly: true });
        expect($(element, 'input.search')).toBeNull();
        expect($(element, '.pill-remove')).toBeNull();
        expect(pillLabels(element)).toEqual(['Golf']);
    });

    it('says when a read-only field is empty', () => {
        const { element } = build({ readOnly: true });
        expect($(element, '.empty-text').textContent).toBe('No values selected.');
    });

    it('shows an error set by the parent and clears it on change', async () => {
        const { element } = build({ required: true });
        expect($(element, 'abbr.slds-required')).not.toBeNull();
        element.setError('Pick at least one value.');
        await flush();
        expect($(element, '.error-text').textContent).toBe('Pick at least one value.');
        $$(element, '[role="option"]')[0].click();
        await flush();
        expect($(element, '.error-text')).toBeNull();
    });

    it('can take focus and handles an empty option list', async () => {
        const { element } = build({ options: null });
        element.focus();
        await flush();
        expect($(element, '.no-matches').textContent).toBe('No values to choose from.');
        expect(element.options).toEqual([]);
    });

    it('resets the highlight only when the options really change', async () => {
        const { element } = build();
        key(element, 'ArrowDown');
        await flush();
        element.options = OPTIONS.map((o) => ({ ...o }));
        await flush();
        expect($$(element, '[role="option"]')[0].className).toContain('slds-has-focus');
        element.options = OPTIONS.slice(1);
        await flush();
        expect($$(element, '.slds-has-focus').length).toBe(0);
    });
});
