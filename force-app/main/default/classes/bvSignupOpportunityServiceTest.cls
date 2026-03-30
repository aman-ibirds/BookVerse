@IsTest
private class bvSignupOpportunityServiceTest {
    @IsTest
    static void createsOpportunityOnContactInsert() {
        Integer beforeCount = [SELECT COUNT() FROM Opportunity];

        Contact c = new Contact(
            FirstName = 'New',
            LastName = 'Reader',
            Email = 'new.reader+' + System.now().getTime() + '@example.com'
        );

        Test.startTest();
        insert c;
        Test.stopTest();

        Integer afterCount = [SELECT COUNT() FROM Opportunity];
        System.assertEquals(beforeCount + 1, afterCount, 'A signup opportunity should be created.');
    }
}
