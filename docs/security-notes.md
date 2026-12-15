# Security notes - Picklist Plus

How Picklist Plus handles access and data, so you can check it before installing. Picklist Plus has not been through the Salesforce AgentExchange security review. It is installed directly from success-solutions.co.uk, and this source code is published so anyone can review it.

## Architecture

- 100% native Lightning Web Components. **No Apex, no custom objects or fields, no triggers, no callouts**, no Named Credentials, no Remote Site Settings, no static resources, no third-party JavaScript, no stored data or secrets.
- Package contents: `picklistPlus` (record page component), `picklistPlusFlow` (Flow screen component), `picklistPlusEditor` (shared editor, not exposed), `picklistPlusUtils` (plain helper functions, not exposed).

## How data is read and written

| Step                                   | API                                      | Who enforces access                                                                                                         |
| -------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Field list, labels, types, editability | `getObjectInfo` (UI API)                 | Platform - returns only fields the user can read; `updateable` reflects object and field edit access                        |
| Record values                          | `getRecord` with `optionalFields`        | Platform - sharing and field-level security; fields the user can't read are left out                                        |
| Picklist values                        | `getPicklistValuesByRecordType` (UI API) | Platform - values for the record's record type, with dependent picklist rules                                               |
| Save                                   | `updateRecord` (Lightning Data Service)  | Platform - object access, field-level security, sharing, validation rules, duplicate rules and triggers all run as the user |

The component never does anything the user couldn't do in the standard edit screen. If the user can't edit the field (or the object), the component shows the values read-only. If they can't edit the record (sharing), the save is rejected by the platform and the component shows Salesforce's message.

The Flow screen component only reads (object info and picklist values) and hands the picks back to the Flow. It never saves.

## Inputs from admins

Admins type field API names (record page) or object and field API names (Flow). These are only used as keys to look up fields in the UI API's object info response, and as `Object.Field` names in `getRecord`'s `optionalFields`. They are never built into SOQL or any query string. Unknown names show a friendly message.

## Output encoding

All text (labels, values, messages) is rendered with LWC template bindings, which escape it. No `innerHTML`, `lwc:dom="manual"`, `eval` or dynamic script.

## Permission sets

None are packaged, because there is nothing to grant: no Apex classes, objects, tabs or custom permissions. Users only need normal access to the fields they edit. (The `demo/` folder has a "Picklist Plus Demo" permission set for the demo fields; it is not part of the package.)

## Code Analyzer

Run: `npm run scan` (Recommended, AppExchange and Security rule selectors). Result on 30 Nov 2026: **0 violations**.

- `code-analyzer.yml` ignores `**/__tests__/**`. Jest tests are excluded from deploys and packages by `.forceignore`; they call LDS test wire adapters directly (`getRecord.emit(...)`) and fake the Flow event, which the LWC lint rules flag. They are not shipped.
- The Flow engine is disabled (no Flows in the package; the demo Flow is outside `force-app`).
- CSS uses SLDS 2 styling hooks with fallbacks (slds no-hardcoded-values rules).

## Tests

- Jest: 62 tests across the four components (`npm run test:unit`). Covers keyboard handling, limits, read-only mode, dependent picklists, record types, save errors, Flow validation and outputs.
- No Apex, so no Apex coverage requirement for this package.

## Non-admin UI test (test org, 30 Nov 2026)

Logged in (Login As) as a Standard User test user (no Picklist Plus permission set exists or is needed; field access comes from the demo permission set):

- Edited and saved Languages (Last Modified By showed the test user).
- With Skills set to read-only in the permission set: Skills showed as pills with no search box and no remove buttons.
- Dependent Skills showed only values valid for the record's Skill Area.
- Inactive value (Squash) showed as "Squash (not in list)" and was kept unless removed.
