# Picklist Plus - user guide

Picklist Plus is a better editor for multi-select picklist fields. Type to search, click to pick, see your picks as pills. It works on any record page, on phones in the Salesforce mobile app, and in Flow screens.

## For admins: add it to a record page

1. Open a record (for example a Contact), click the gear icon and choose **Edit Page**.
2. Drag **Picklist Plus** from the Custom components list onto the page.
3. Fill in the settings:
    - **Multi-select field API names** - one or more fields on this object, separated by commas, e.g. `Interests__c, Languages__c`. Find the API name in Setup > Object Manager > the object > Fields & Relationships.
    - **Title** - optional. Blank uses the field label (or "Multi-select fields" if there are several).
    - **Rows shown** - how many values show before the list scrolls (default 6).
    - **Maximum selections** - most values a user can pick in each field. 0 means no limit. Users can't save a field that is over the limit. To enforce a limit everywhere (imports, API, other screens), also add a validation rule such as `PICKLISTCOUNT(Interests__c) > 3`.
    - **Show Select all and Clear** - on by default.
4. Save and activate the page. To use it on phones, choose "Desktop and phone" when activating.

Tip: you can remove the field from the page layout's detail section so people only edit it in Picklist Plus.

## For admins: add it to a Flow screen

1. In a Screen element, drag **Picklist Plus (Flow)** from the Custom section.
2. Set **Object API name** (e.g. `Contact`) and **Field API name** (e.g. `Interests__c`).
3. Optional settings: Label, Help text, Value (starting picks, e.g. `{!Contact.Interests__c}`), Record type ID, Controlling field value (for dependent picklists), Required, Read only, Maximum selections, Rows shown, Hide Select all and Clear.
4. Use the outputs in later elements:
    - **Value** - the picks as a semicolon-separated text, ready to save into a multi-select field with Update Records.
    - **Selected values (collection)** - a text collection to loop over.
    - **Number selected** - how many were picked.

The Flow component never saves on its own; your Flow decides what to do with the picks.

## For users: editing values

- **Pick a value:** click it. Other picks stay picked - no Ctrl or Cmd needed. Click again to unpick.
- **Search:** type in the box to filter the list. Press **Enter** to pick the highlighted value (or the only match).
- **Keyboard:** **Up** and **Down** move through the list, **Enter** picks or unpicks, **Backspace** in an empty search box removes the last pill, **Escape** clears the search.
- **Remove a value:** click the x on its pill.
- **Select all / Clear:** Select all picks every value shown (when you have typed a search, only the matches).
- **Save or Cancel** appear at the bottom of the card when you change something (record pages only).

## What you might see

- **"(not in list)" on a pill** - the record holds a value that's no longer active in the picklist (or isn't valid for the record type or controlling field). It stays on the record unless you remove it.
- **Values depend on ... Set ... first** - the field is a dependent picklist and its controlling field is empty. Fill in the controlling field and save, then the values appear.
- **No search box, no x on the pills** - you can see the field but you're not allowed to edit it.
- **"... isn't a field on ..., or you don't have access to it"** - check the API name in the component settings, or your field-level security.
- **A save error from Salesforce** (for example a validation rule, or "insufficient access") - the record wasn't changed. Fix the problem and save again.

## Good to know

- Values are saved in the picklist's own order, like the standard editor.
- Picklist Plus uses Salesforce's own Lightning Data Service, so field-level security, sharing, record types, validation rules and automation all apply as normal. No data leaves your org.
- No permission set is needed. Users just need access to the fields.
