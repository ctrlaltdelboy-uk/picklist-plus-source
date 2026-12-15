# Demo metadata (not part of the package)

- Contact fields: Languages (multi-select, 24 values incl. a long one), Skill Area (picklist) and Skills
  (multi-select that depends on Skill Area, with long values to show wrapping).
- Permission set "Picklist Plus Demo" (edit access to those fields).
- Contact record page "Picklist Plus Demo Contact" with two Picklist Plus components: Languages + Skills, and
  Interests with a limit of 3 (Interests is Picklist Tally's demo field; in an org without it the component just
  says the field isn't there).
- Screen flow "Picklist Plus Demo" (the Flow screen version on Languages, required, up to 4).

## Set up a demo org

1. Deploy the app, then the demo: `sf project deploy start --source-dir demo --target-org <alias>`
2. Seed data: `sf apex run --file demo/seed-data.apex --target-org <alias>` (updates up to 40 existing Contacts).
3. Make the page the Contact record page: Setup > Lightning App Builder > Picklist Plus Demo Contact > Activation.
4. For screenshots and the video: `sf apex run --file demo/showcase-contact.apex` makes "Priya Shah" with nice values (rerun it to reset her after recording).
5. Give demo users the "Picklist Plus Demo" permission set. Run the flow at `/flow/Picklist_Plus_Demo`.
