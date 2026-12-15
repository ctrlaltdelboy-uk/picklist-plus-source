// Demo only: give some existing Contacts sample Languages, Skill Area and Skills values.
// Run: sf apex run --file demo/seed-data.apex --target-org <alias>
List<String> langs = new List<String>{ 'English', 'French', 'Spanish', 'German', 'Polish', 'Welsh', 'Urdu', 'Mandarin', 'Hindi', 'Italian' };
Map<String, List<String>> skills = new Map<String, List<String>>{
    'Technical' => new List<String>{ 'Apex and Lightning Web Components development', 'Flow and process automation', 'Security, sharing and permission design' },
    'Business' => new List<String>{ 'Business analysis and requirements gathering', 'Project management', 'Training and user adoption' },
    'Creative' => new List<String>{ 'Copywriting', 'Graphic design' }
};
List<String> areas = new List<String>(skills.keySet());
List<Contact> contacts = [SELECT Id FROM Contact ORDER BY CreatedDate LIMIT 40];
Integer i = 0;
for (Contact c : contacts) {
    String area = areas[Math.mod(i, areas.size())];
    List<String> areaSkills = skills.get(area);
    c.Skill_Area__c = area;
    c.Skills__c = areaSkills[Math.mod(i, areaSkills.size())];
    c.Languages__c = 'English;' + langs[Math.mod(i * 3 + 1, langs.size())];
    i++;
}
update contacts;
System.debug(contacts.size() + ' contacts updated');
