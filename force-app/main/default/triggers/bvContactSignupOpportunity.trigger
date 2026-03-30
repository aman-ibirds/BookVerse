trigger bvContactSignupOpportunity on Contact (after insert) {
    if (Trigger.isAfter && Trigger.isInsert) {
        bvSignupOpportunityService.createForNewContacts(Trigger.new);
    }
}
