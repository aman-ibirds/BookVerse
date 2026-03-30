public with sharing class bvSignupOpportunityService {
    public static void createForNewContacts(List<Contact> newContacts) {
        if (newContacts == null || newContacts.isEmpty()) {
            return;
        }

        String stageName = getDefaultOpportunityStage();
        Date closeDate = Date.today().addDays(30);

        List<Opportunity> opportunities = new List<Opportunity>();
        for (Contact c : newContacts) {
            if (String.isBlank(c.LastName)) {
                continue;
            }

            Opportunity opp = new Opportunity();
            opp.Name = 'BookVerse Signup - ' + c.LastName;
            opp.StageName = stageName;
            opp.CloseDate = closeDate;
            opp.Description = 'Auto-created from signup contact: ' + c.Id;
            opportunities.add(opp);
        }

        if (!opportunities.isEmpty()) {
            insert opportunities;
        }
    }

    private static String getDefaultOpportunityStage() {
        OpportunityStage stageRow = [
            SELECT MasterLabel
            FROM OpportunityStage
            WHERE IsActive = true
            ORDER BY SortOrder ASC
            LIMIT 1
        ];
        return stageRow.MasterLabel;
    }
}
