Id productId = [SELECT Id FROM Product2 WHERE ProductCode = 'standard-monthly' AND IsActive = true LIMIT 1].Id;

bvSubscriptionService.CreateSubscriptionRequest req = new bvSubscriptionService.CreateSubscriptionRequest();
req.userId = UserInfo.getUserId();
req.contactFirstName = 'BookVerse';
req.contactLastName = 'Reader';
req.contactEmail = 'bookverse.reader+' + DateTime.now().getTime() + '@example.com';
req.productId = productId;
req.billingCycle = 'Monthly';
req.autoRenew = true;
req.subscriptionStatus = 'Active';

bvSubscriptionService.CreateSubscriptionResult res = bvSubscriptionService.createSubscription(req);
System.debug('SUB_ID=' + res.subscriptionId);
