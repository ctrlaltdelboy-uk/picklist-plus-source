import { LightningElement, api } from 'lwc';
import { filterOptions, sortByOptions, splitValue } from 'c/picklistPlusUtils';

const ROW_HEIGHT_REM = 2.25;
const DEFAULT_ROWS = 6;

/**
 * The shared multi-select editor: search box, removable pills and a list that keeps picks on click.
 * Fires "change" with detail { value: string[] } whenever the picks change.
 */
export default class PicklistPlusEditor extends LightningElement {
    @api label;
    @api helpText;
    @api readOnly = false;
    @api required = false;
    @api showSelectAll = false;

    _options = [];
    _selected = [];
    _maxSelections = 0;
    _rowsShown = DEFAULT_ROWS;
    searchText = '';
    activeIndex = -1;
    errorMessage;

    @api
    get options() {
        return this._options;
    }
    set options(value) {
        const next = Array.isArray(value) ? value.map((o) => ({ label: o.label, value: o.value })) : [];
        // Parents pass a fresh array on every render; only reset the highlight when the values really change.
        if (optionKey(next) !== optionKey(this._options)) {
            this.activeIndex = -1;
        }
        this._options = next;
    }

    @api
    get value() {
        return [...this._selected];
    }
    set value(v) {
        this._selected = splitValue(v);
    }

    @api
    get maxSelections() {
        return this._maxSelections;
    }
    set maxSelections(v) {
        const n = parseInt(v, 10);
        this._maxSelections = Number.isFinite(n) && n > 0 ? n : 0;
    }

    @api
    get rowsShown() {
        return this._rowsShown;
    }
    set rowsShown(v) {
        const n = parseInt(v, 10);
        this._rowsShown = Number.isFinite(n) && n > 0 ? n : DEFAULT_ROWS;
    }

    /** Shows a message under the editor (used by Flow validation). Pass nothing to clear it. */
    @api
    setError(message) {
        this.errorMessage = message;
    }

    /** Puts the keyboard focus in the search box. */
    @api
    focus() {
        const input = this.template.querySelector('input.search');
        if (input) {
            input.focus();
        }
    }

    // ---- view state ----

    get filtered() {
        return filterOptions(this._options, this.searchText);
    }

    get limitReached() {
        return this._maxSelections > 0 && this._selected.length >= this._maxSelections;
    }

    get optionViews() {
        const selected = new Set(this._selected);
        const limit = this.limitReached;
        return this.filtered.map((o, i) => {
            const isSelected = selected.has(o.value);
            const isDisabled = limit && !isSelected;
            const active = i === this.activeIndex;
            let className = 'slds-media slds-media_center slds-listbox__option slds-listbox__option_plain option';
            if (active) className += ' slds-has-focus';
            if (isSelected) className += ' is-selected';
            if (isDisabled) className += ' is-disabled';
            return {
                ...o,
                id: 'option-' + i,
                index: i,
                selected: isSelected,
                ariaSelected: isSelected ? 'true' : 'false',
                ariaDisabled: isDisabled ? 'true' : 'false',
                className
            };
        });
    }

    get noOptionViews() {
        return this.filtered.length === 0;
    }

    get editable() {
        return !this.readOnly;
    }

    get activeDescendant() {
        return this.activeIndex >= 0 && this.activeIndex < this.filtered.length ? 'option-' + this.activeIndex : null;
    }

    get pills() {
        const labels = new Map(this._options.map((o) => [o.value, o.label]));
        return sortByOptions(this._selected, this._options).map((v) => {
            const known = labels.has(v);
            return {
                value: v,
                label: known ? labels.get(v) : v + ' (not in list)',
                title: known ? labels.get(v) : 'This value is no longer in the list. It stays unless you remove it.',
                removeLabel: 'Remove ' + (known ? labels.get(v) : v),
                className: known ? 'slds-pill pill' : 'slds-pill pill pill-unknown'
            };
        });
    }

    get hasPills() {
        return this._selected.length > 0;
    }

    get countText() {
        const base = `${this._selected.length} of ${this._options.length} selected`;
        return this._maxSelections > 0 ? `${base} (up to ${this._maxSelections})` : base;
    }

    get limitText() {
        return this.limitReached ? `You can pick up to ${this._maxSelections}. Remove one to pick another.` : null;
    }

    get listStyle() {
        return `max-height: ${this._rowsShown * ROW_HEIGHT_REM}rem`;
    }

    get selectAllLabel() {
        return this.searchText ? 'Select shown' : 'Select all';
    }

    get selectAllDisabled() {
        const selected = new Set(this._selected);
        return this.limitReached || !this.filtered.some((o) => !selected.has(o.value));
    }

    get clearDisabled() {
        return this._selected.length === 0;
    }

    get noMatchesText() {
        return this._options.length ? 'No values match "' + this.searchText + '".' : 'No values to choose from.';
    }

    get groupClass() {
        return this.errorMessage ? 'slds-form-element slds-has-error' : 'slds-form-element';
    }

    get searchLabel() {
        return 'Search ' + (this.label || 'values');
    }

    // ---- actions ----

    toggle(value) {
        if (this._selected.includes(value)) {
            this.setSelected(this._selected.filter((v) => v !== value));
        } else if (!this.limitReached) {
            this.setSelected([...this._selected, value]);
        }
    }

    setSelected(values) {
        this._selected = sortByOptions(values, this._options);
        this.errorMessage = undefined;
        this.dispatchEvent(new CustomEvent('change', { detail: { value: [...this._selected] } }));
    }

    handleSearch(event) {
        this.searchText = event.target.value;
        this.activeIndex = this.searchText && this.filtered.length ? 0 : -1;
    }

    handleKeyDown(event) {
        const count = this.filtered.length;
        switch (event.key) {
            case 'ArrowDown':
            case 'Down':
                event.preventDefault();
                if (count) this.moveActive(this.activeIndex < count - 1 ? this.activeIndex + 1 : this.activeIndex);
                break;
            case 'ArrowUp':
            case 'Up':
                event.preventDefault();
                if (count) this.moveActive(this.activeIndex > 0 ? this.activeIndex - 1 : 0);
                break;
            case 'Enter':
                event.preventDefault();
                if (this.activeIndex >= 0 && this.activeIndex < count) {
                    this.toggle(this.filtered[this.activeIndex].value);
                } else if (count === 1) {
                    this.toggle(this.filtered[0].value);
                }
                break;
            case 'Backspace':
                if (!this.searchText && this._selected.length) {
                    event.preventDefault();
                    const ordered = sortByOptions(this._selected, this._options);
                    const last = ordered[ordered.length - 1];
                    this.setSelected(this._selected.filter((v) => v !== last));
                }
                break;
            case 'Escape':
            case 'Esc':
                if (this.searchText) {
                    event.preventDefault();
                    event.stopPropagation();
                    this.clearSearch();
                }
                break;
            default:
                break;
        }
    }

    moveActive(index) {
        this.activeIndex = index;
        // Keep the highlighted option in view once the list has re-rendered.
        Promise.resolve().then(() => {
            const node = this.template.querySelector(`[data-index="${index}"]`);
            if (node && typeof node.scrollIntoView === 'function') {
                node.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    clearSearch() {
        this.searchText = '';
        this.activeIndex = -1;
        const input = this.template.querySelector('input.search');
        if (input) {
            input.value = '';
        }
    }

    handleOptionMouseDown(event) {
        // Keep focus in the search box so the keyboard keeps working after a click.
        event.preventDefault();
    }

    handleOptionClick(event) {
        const index = parseInt(event.currentTarget.dataset.index, 10);
        const option = this.filtered[index];
        if (option) {
            this.activeIndex = index;
            this.toggle(option.value);
        }
    }

    handleRemove(event) {
        const value = event.currentTarget.dataset.value;
        this.setSelected(this._selected.filter((v) => v !== value));
        this.focus();
    }

    handleSelectAll() {
        const selected = [...this._selected];
        for (const o of this.filtered) {
            if (this._maxSelections > 0 && selected.length >= this._maxSelections) {
                break;
            }
            if (!selected.includes(o.value)) {
                selected.push(o.value);
            }
        }
        this.setSelected(selected);
    }

    handleClear() {
        this.setSelected([]);
        this.focus();
    }
}

function optionKey(options) {
    return options.map((o) => o.value + '\u0000' + o.label).join('\u0001');
}
