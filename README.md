# Picklist Plus

A free, 100% native Salesforce component for editing multi-select picklists. It replaces the cramped dual list box with a searchable list of tick boxes and removable pills. It works on Lightning record pages (desktop and phone) and in Flow screens.

![Picklist Plus in action: type to search, Enter to pick, click to pick, one click to remove](docs/images/picklist-plus-demo.gif)

- Install and user guide: https://success-solutions.co.uk/apps/picklist-plus
- Built by Darren Ferneyhough at Success Solutions Ltd (https://success-solutions.co.uk)
- How it was built: most of the code was written with Claude, Anthropic's AI coding assistant. Darren designed it and tested every feature in Salesforce orgs, including Professional Edition and on a phone.

## What's in the package

Only Lightning Web Components, in `force-app/main/default/lwc`:

| Component            | What it does                                                            |
| -------------------- | ----------------------------------------------------------------------- |
| `picklistPlus`       | The record page component. Reads and saves the field.                   |
| `picklistPlusFlow`   | The Flow screen component. Reads only and hands picks back to the Flow. |
| `picklistPlusEditor` | The shared editor used by both (not exposed on its own).                |
| `picklistPlusUtils`  | Plain helper functions.                                                 |

There is no Apex, no custom objects or fields, no triggers, no callouts, no stored data and no third-party JavaScript. All reads and saves go through Salesforce's own Lightning Data Service and UI API, as the signed-in user, so sharing, field-level security and validation rules all apply. Nothing leaves your org. See [docs/security-notes.md](docs/security-notes.md) for the detail.

## Which version this is

The released package is **Picklist Plus 1.0** (package version `1.0.0-1`, ID `04tgK000000gCftQAE`), a second-generation managed package in the `sslabs` namespace. The code in `force-app` is exactly the code that version was built from.

## Folders

- `force-app` - the packaged components and their Jest tests (tests are not packaged).
- `demo` - demo fields, a record page, a screen flow and seed scripts for a test org. Not packaged. See [demo/README.md](demo/README.md).
- `docs` - user guide and security notes.

## Run the checks yourself

```
npm ci
npm run test:unit   # Jest unit tests
npm run lint        # ESLint
npm run scan        # Salesforce Code Analyzer (needs the sf CLI and the code-analyzer plugin)
```

To try it in a scratch org: `sf org create scratch --definition-file config/project-scratch-def.json`, then `sf project deploy start --source-dir force-app`.

## Licence

MIT - see [LICENSE](LICENSE).

Salesforce, Lightning and AgentExchange are trademarks of Salesforce, Inc. Picklist Plus is an independent app and is not made or endorsed by Salesforce.
