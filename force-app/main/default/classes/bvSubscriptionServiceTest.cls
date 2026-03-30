@IsTest
private class bvSubscriptionServiceTest {
    @IsTest
    static void testCreateSubscriptionWithNewContact() {
        Product2 p = new Product2(Name = 'BookVerse Premium', ProductCode = 'premium', IsActive = true);
        insert p;
        Id stdPbId = Test.getStandardPricebookId();
        insert new PricebookEntry(
            Pricebook2Id = stdPbId,
            Product2Id = p.Id,
            UnitPrice = 29,
            IsActive = true
        );

        bvSubscriptionService.CreateSubscriptionRequest req = new bvSubscriptionService.CreateSubscriptionRequest();
        req.contactFirstName = 'Aman';
        req.contactLastName = 'Reader';
        req.contactEmail = 'aman.reader@example.com';
        req.planKey = 'premium';
        req.amount = 29;
        req.autoRenew = null;
        req.startDate = Date.today();
        req.billingCycle = 'Monthly';
        req.paymentStatus = 'Pending';
        req.subscriptionStatus = 'Active';

        Test.startTest();
        bvSubscriptionService.CreateSubscriptionResult res = bvSubscriptionService.createSubscription(req);
        Test.stopTest();

        System.assertNotEquals(null, res, 'Result must be returned.');
        System.assertNotEquals(null, res.contactId, 'Contact should be created.');
        System.assertNotEquals(null, res.opportunityId, 'Opportunity should be created.');
        System.assertNotEquals(null, res.subscriptionId, 'Subscription should be created.');

        Subscription__c insertedSub = [
            SELECT Name, User__c, Auto_Renew__c, Start_Date__c, End_Date__c, Next_Billing_Date__c, Amount__c, Payment_Status__c
            FROM Subscription__c
            WHERE Id = :res.subscriptionId
            LIMIT 1
        ];
        System.assertEquals(true, insertedSub.Auto_Renew__c, 'Null auto-renew should default to true.');
        System.assertEquals(UserInfo.getUserId(), insertedSub.User__c, 'Current user should be assigned when request user is missing.');
        System.assert(insertedSub.Name.startsWith('Subscription - '), 'Subscription name should include plan prefix.');
        System.assertEquals(Date.today(), insertedSub.Start_Date__c, 'Start date should default to today.');
        System.assertEquals(Date.today().addMonths(1), insertedSub.End_Date__c, 'Monthly plan should create one-month end date.');
        System.assertEquals(insertedSub.End_Date__c, insertedSub.Next_Billing_Date__c, 'Next billing should match end date by default.');
        System.assertEquals(29, insertedSub.Amount__c, 'Amount should use request or product pricing.');
        System.assertEquals('Pending', insertedSub.Payment_Status__c, 'Payment status should respect provided value.');
    }

    @IsTest
    static void testOnlyOneActiveSubscriptionPerUser() {
        Product2 starter = new Product2(Name = 'BookVerse Starter', ProductCode = 'starter', IsActive = true);
        Product2 premium = new Product2(Name = 'BookVerse Premium', ProductCode = 'premium', IsActive = true);
        insert new List<Product2>{ starter, premium };

        Id runningUserId = UserInfo.getUserId();
        Subscription__c existing = new Subscription__c(
            User__c = runningUserId,
            Product__c = starter.Id,
            Status__c = 'Active',
            Payment_Status__c = 'Paid',
            Billing_Cycle__c = 'Monthly',
            Start_Date__c = Date.today().addDays(-20),
            Amount__c = 9
        );
        insert existing;

        bvSubscriptionService.CreateSubscriptionRequest req = new bvSubscriptionService.CreateSubscriptionRequest();
        req.userId = runningUserId;
        req.contactFirstName = 'Aman';
        req.contactLastName = 'Reader';
        req.contactEmail = 'aman.active@example.com';
        req.planKey = 'premium';
        req.amount = 29;
        req.autoRenew = true;
        req.startDate = Date.today();
        req.paymentStatus = 'Pending';
        req.subscriptionStatus = 'Active';

        Test.startTest();
        bvSubscriptionService.createSubscription(req);
        Test.stopTest();

        Integer activeCount = [
            SELECT COUNT()
            FROM Subscription__c
            WHERE User__c = :runningUserId
              AND Status__c = 'Active'
        ];
        System.assertEquals(1, activeCount, 'Only one active subscription should remain for a user.');
    }

    @IsTest
    static void testGetActiveProducts() {
        insert new Product2(Name = 'BookVerse Starter', IsActive = true);
        insert new Product2(Name = 'Inactive Product', IsActive = false);

        Test.startTest();
        List<Product2> rows = bvSubscriptionService.getActiveProducts(20);
        Test.stopTest();

        System.assert(rows.size() > 0, 'Active products should be returned.');
        for (Product2 p : rows) {
            System.assertEquals(true, p.IsActive, 'Only active products should be included.');
        }
    }

    @IsTest
    static void testGetSubscriptionPlans() {
        Product2 monthly = new Product2(
            Name = 'BookVerse Starter',
            ProductCode = 'starter-monthly',
            Family = 'Monthly',
            Description = '- 3 books each month\n- Mobile reading',
            IsActive = true
        );
        insert monthly;

        Id stdPbId = Test.getStandardPricebookId();
        insert new PricebookEntry(
            Pricebook2Id = stdPbId,
            Product2Id = monthly.Id,
            UnitPrice = 9,
            IsActive = true
        );

        Test.startTest();
        List<bvSubscriptionService.SubscriptionPlan> rows = bvSubscriptionService.getSubscriptionPlans(10);
        Test.stopTest();

        System.assert(rows.size() > 0, 'Plan rows should be returned.');
        System.assertNotEquals(null, rows[0].productId, 'Plan must include Product2 Id.');
        System.assertNotEquals(null, rows[0].billingCycle, 'Plan should include billing cycle.');
    }
}
