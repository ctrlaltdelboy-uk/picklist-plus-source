// Demo only: one Contact with a realistic (made-up) name and values, for listing screenshots and the video.
// Safe to run again (resets the values). Run after seed-data.apex: sf apex run --file demo/showcase-contact.apex --target-org <alias>
Contact c = [SELECT Id, AccountId FROM Contact WHERE LastName IN ('Demo 1', 'Shah') ORDER BY LastName DESC LIMIT 1];
c.FirstName = 'Priya';
c.LastName = 'Shah';
c.Title = 'Senior Salesforce Consultant';
c.Email = 'priya.shah@example.com';
c.Skill_Area__c = 'Technical';
c.Skills__c = 'Apex and Lightning Web Components development;Security, sharing and permission design';
c.Languages__c = 'English;Gujarati;Hindi;British Sign Language (BSL)';
update c;
Account a = new Account(Id = c.AccountId, Name = 'Harbour Lane Consulting');
update a;
System.debug('Showcase contact ' + c.Id);
