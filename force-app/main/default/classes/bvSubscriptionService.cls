public with sharing class bvSubscriptionService {
    public class CreateSubscriptionRequest {
        @AuraEnabled public Id contactId;
        @AuraEnabled public Id userId;
        @AuraEnabled public String planKey;
        @AuraEnabled public String contactFirstName;
        @AuraEnabled public String contactLastName;
        @AuraEnabled public String contactEmail;

        @AuraEnabled public Id productId;

        @AuraEnabled public Date startDate;
        @AuraEnabled public Date endDate;
        @AuraEnabled public String billingCycle;
        @AuraEnabled public Decimal amount;
        @AuraEnabled public Boolean autoRenew;
        @AuraEnabled public String paymentStatus;
        @AuraEnabled public String subscriptionStatus;
    }

    public class CreateSubscriptionResult {
        @AuraEnabled public Id contactId;
        @AuraEnabled public Id opportunityId;
        @AuraEnabled public Id subscriptionId;
    }

    public class SubscriptionSummary {
        @AuraEnabled public Id subscriptionId;
        @AuraEnabled public String planName;
        @AuraEnabled public String status;
        @AuraEnabled public String billingCycle;
        @AuraEnabled public Decimal amount;
        @AuraEnabled public Date startDate;
        @AuraEnabled public Date endDate;
        @AuraEnabled public String paymentStatus;
    }

    public class SubscriptionPlan {
        @AuraEnabled public Id productId;
        @AuraEnabled public String planKey;
        @AuraEnabled public String title;
        @AuraEnabled public String description;
        @AuraEnabled public String billingCycle;
        @AuraEnabled public Decimal amount;
        @AuraEnabled public String price;
        @AuraEnabled public Boolean featured;
        @AuraEnabled public List<String> highlights;
    }

    private class ProductContext {
        public Id productId;
        public String productName;
        public String productFamily;
        public Decimal standardAmount;
    }

    @AuraEnabled
    public static CreateSubscriptionResult createSubscription(CreateSubscriptionRequest requestData) {
        if (requestData == null) {
            throw new AuraHandledException('Request is required.');
        }

        if (requestData.productId == null) {
            requestData.productId = resolveProductIdFromPlanKey(requestData.planKey);
        }
        if (requestData.productId == null) {
            throw new AuraHandledException('No active product is available for subscription.');
        }

        ProductContext productContext = loadProductContext(requestData.productId);
        if (productContext == null) {
            throw new AuraHandledException('Selected subscription product was not found.');
        }

        Id effectiveUserId = resolveEffectiveUserId(requestData.userId);
        String effectiveBillingCycle = normalizeBillingCycle(
            String.isBlank(requestData.billingCycle) ? productContext.productFamily : requestData.billingCycle
        );
        Date effectiveStartDate = requestData.startDate == null ? Date.today() : requestData.startDate;
        Date effectiveEndDate = requestData.endDate == null
            ? calculateEndDate(effectiveStartDate, effectiveBillingCycle)
            : requestData.endDate;
        Decimal effectiveAmount = requestData.amount == null ? productContext.standardAmount : requestData.amount;
        Boolean effectiveAutoRenew = requestData.autoRenew == null ? true : requestData.autoRenew;
        String effectivePaymentStatus = normalizePaymentStatus(requestData.paymentStatus);
        String effectiveSubscriptionStatus = normalizeSubscriptionStatus(requestData.subscriptionStatus);

        Id contactId = resolveContactId(requestData);
        Id opportunityId = createOpportunity(contactId, productContext.productName, effectiveAmount);
        Id subscriptionId = createSubscriptionRecord(
            requestData,
            productContext,
            effectiveUserId,
            effectiveStartDate,
            effectiveEndDate,
            effectiveBillingCycle,
            effectiveAmount,
            effectiveAutoRenew,
            effectivePaymentStatus,
            effectiveSubscriptionStatus
        );

        CreateSubscriptionResult resultData = new CreateSubscriptionResult();
        resultData.contactId = contactId;
        resultData.opportunityId = opportunityId;
        resultData.subscriptionId = subscriptionId;
        return resultData;
    }

    @AuraEnabled(cacheable=true)
    public static List<Product2> getActiveProducts(Integer maxRows) {
        Integer limitRows = (maxRows == null || maxRows <= 0 || maxRows > 200) ? 50 : maxRows;
        return [
            SELECT Id, Name, ProductCode, IsActive, Family
            FROM Product2
            WHERE IsActive = true
            ORDER BY Name
            LIMIT :limitRows
        ];
    }

    @AuraEnabled(cacheable=true)
    public static List<SubscriptionPlan> getSubscriptionPlans(Integer maxRows) {
        Integer limitRows = (maxRows == null || maxRows <= 0 || maxRows > 200) ? 50 : maxRows;

        List<Product2> products = [
            SELECT Id, Name, ProductCode, Description, Family,
                (SELECT Id, UnitPrice, IsActive, Pricebook2.IsActive, Pricebook2.IsStandard
                 FROM PricebookEntries
                 WHERE IsActive = true AND Pricebook2.IsActive = true
                 ORDER BY Pricebook2.IsStandard DESC, CreatedDate DESC)
            FROM Product2
            WHERE IsActive = true
            ORDER BY Name
            LIMIT :limitRows
        ];

        List<SubscriptionPlan> plans = new List<SubscriptionPlan>();
        for (Product2 row : products) {
            SubscriptionPlan plan = new SubscriptionPlan();
            plan.productId = row.Id;
            plan.planKey = String.isBlank(row.ProductCode) ? row.Name : row.ProductCode;
            plan.title = row.Name;
            plan.description = row.Description;
            plan.billingCycle = normalizeBillingCycle(row.Family);
            plan.amount = resolvePlanAmount(row.PricebookEntries);
            plan.price = formatPrice(plan.amount, plan.billingCycle);
            plan.featured = isFeaturedPlan(row);
            plan.highlights = resolveHighlights(row.Description);
            plans.add(plan);
        }
        return plans;
    }

    @AuraEnabled(cacheable=true)
    public static SubscriptionSummary getCurrentSubscription(Id userId) {
        if (userId == null) {
            return null;
        }

        List<Subscription__c> activeRows = [
            SELECT Id, Product__r.Name, Status__c, Billing_Cycle__c, Amount__c, Start_Date__c, End_Date__c, Payment_Status__c
            FROM Subscription__c
            WHERE User__c = :userId
              AND Status__c = 'Active'
            ORDER BY Start_Date__c DESC, CreatedDate DESC
            LIMIT 1
        ];

        Subscription__c picked;
        if (!activeRows.isEmpty()) {
            picked = activeRows[0];
        } else {
            List<Subscription__c> latestRows = [
                SELECT Id, Product__r.Name, Status__c, Billing_Cycle__c, Amount__c, Start_Date__c, End_Date__c, Payment_Status__c
                FROM Subscription__c
                WHERE User__c = :userId
                ORDER BY Start_Date__c DESC, CreatedDate DESC
                LIMIT 1
            ];
            if (!latestRows.isEmpty()) {
                picked = latestRows[0];
            }
        }

        if (picked == null) {
            return null;
        }

        SubscriptionSummary summary = new SubscriptionSummary();
        summary.subscriptionId = picked.Id;
        summary.planName = picked.Product__r != null ? picked.Product__r.Name : null;
        summary.status = picked.Status__c;
        summary.billingCycle = picked.Billing_Cycle__c;
        summary.amount = picked.Amount__c;
        summary.startDate = picked.Start_Date__c;
        summary.endDate = picked.End_Date__c;
        summary.paymentStatus = picked.Payment_Status__c;
        return summary;
    }

    private static Id resolveContactId(CreateSubscriptionRequest requestData) {
        if (requestData.contactId != null) {
            return requestData.contactId;
        }

        if (!String.isBlank(requestData.contactEmail)) {
            List<Contact> existing = [
                SELECT Id
                FROM Contact
                WHERE Email = :requestData.contactEmail
                ORDER BY CreatedDate DESC
                LIMIT 1
            ];
            if (!existing.isEmpty()) {
                return existing[0].Id;
            }
        }

        String lastName = String.isBlank(requestData.contactLastName) ? 'Reader' : requestData.contactLastName.trim();
        Contact c = new Contact(
            FirstName = requestData.contactFirstName,
            LastName = lastName,
            Email = requestData.contactEmail
        );
        insert c;
        return c.Id;
    }

    private static Id createOpportunity(Id contactId, String productName, Decimal amount) {
        String stageName = getDefaultOpportunityStage();
        Opportunity opp = new Opportunity();
        String safeProductName = String.isBlank(productName) ? 'Plan' : productName;
        opp.Name = 'BookVerse Subscription - ' + safeProductName + ' - ' + Date.today().format();
        opp.StageName = stageName;
        opp.CloseDate = Date.today().addDays(30);
        if (amount != null) {
            opp.Amount = amount;
        }
        insert opp;
        return opp.Id;
    }

    private static Id createSubscriptionRecord(
        CreateSubscriptionRequest requestData,
        ProductContext productContext,
        Id effectiveUserId,
        Date effectiveStartDate,
        Date effectiveEndDate,
        String effectiveBillingCycle,
        Decimal effectiveAmount,
        Boolean effectiveAutoRenew,
        String effectivePaymentStatus,
        String effectiveSubscriptionStatus
    ) {
        deactivateExistingActiveSubscriptions(effectiveUserId);

        Subscription__c sub = new Subscription__c();
        String safeProductName = String.isBlank(productContext.productName) ? 'Plan' : productContext.productName;
        sub.Name = 'Subscription - ' + safeProductName;
        sub.Product__c = requestData.productId;
        sub.User__c = effectiveUserId;
        sub.Start_Date__c = effectiveStartDate;
        sub.End_Date__c = effectiveEndDate;
        sub.Next_Billing_Date__c = effectiveEndDate;
        sub.Billing_Cycle__c = effectiveBillingCycle;
        sub.Amount__c = effectiveAmount;
        sub.Auto_Renew__c = effectiveAutoRenew;
        sub.Payment_Status__c = effectivePaymentStatus;
        sub.Status__c = effectiveSubscriptionStatus;
        insert sub;
        return sub.Id;
    }

    private static Id resolveProductIdFromPlanKey(String planKey) {
        List<Product2> activeProducts = [
            SELECT Id, Name, ProductCode
            FROM Product2
            WHERE IsActive = true
            ORDER BY Name
            LIMIT 200
        ];
        if (activeProducts.isEmpty()) {
            return null;
        }

        if (!String.isBlank(planKey)) {
            String normalized = planKey.trim().toLowerCase();
            for (Product2 p : activeProducts) {
                String nameValue = p.Name == null ? '' : p.Name.toLowerCase();
                String codeValue = p.ProductCode == null ? '' : p.ProductCode.toLowerCase();
                if (nameValue.contains(normalized) || codeValue.contains(normalized)) {
                    return p.Id;
                }
            }
        }

        return activeProducts[0].Id;
    }

    private static ProductContext loadProductContext(Id productId) {
        List<Product2> rows = [
            SELECT Id, Name, Family,
                (SELECT Id, UnitPrice, IsActive, Pricebook2.IsActive, Pricebook2.IsStandard
                 FROM PricebookEntries
                 WHERE IsActive = true AND Pricebook2.IsActive = true
                 ORDER BY Pricebook2.IsStandard DESC, CreatedDate DESC)
            FROM Product2
            WHERE Id = :productId
              AND IsActive = true
            LIMIT 1
        ];
        if (rows.isEmpty()) {
            return null;
        }

        Product2 row = rows[0];
        ProductContext context = new ProductContext();
        context.productId = row.Id;
        context.productName = row.Name;
        context.productFamily = row.Family;
        context.standardAmount = resolvePlanAmount(row.PricebookEntries);
        return context;
    }

    private static Id resolveEffectiveUserId(Id incomingUserId) {
        if (incomingUserId != null) {
            return incomingUserId;
        }
        String userType = UserInfo.getUserType();
        if (userType == 'Guest') {
            return null;
        }
        return UserInfo.getUserId();
    }

    private static Date calculateEndDate(Date startDate, String billingCycle) {
        Date anchor = startDate == null ? Date.today() : startDate;
        return billingCycle == 'Yearly' ? anchor.addMonths(12) : anchor.addMonths(1);
    }

    private static void deactivateExistingActiveSubscriptions(Id userId) {
        if (userId == null) {
            return;
        }

        List<Subscription__c> activeSubs = [
            SELECT Id, Status__c, End_Date__c
            FROM Subscription__c
            WHERE User__c = :userId
              AND Status__c = 'Active'
        ];

        if (activeSubs.isEmpty()) {
            return;
        }

        Date todayDate = Date.today();
        for (Subscription__c row : activeSubs) {
            row.Status__c = 'Inactive';
            if (row.End_Date__c == null || row.End_Date__c > todayDate) {
                row.End_Date__c = todayDate;
            }
        }
        update activeSubs;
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

    private static Decimal resolvePlanAmount(List<PricebookEntry> rows) {
        if (rows == null || rows.isEmpty()) {
            return null;
        }
        for (PricebookEntry row : rows) {
            if (row.Pricebook2 != null && row.Pricebook2.IsStandard) {
                return row.UnitPrice;
            }
        }
        return rows[0].UnitPrice;
    }

    private static String formatPrice(Decimal amount, String billingCycle) {
        if (amount == null) {
            return 'Contact sales';
        }
        String suffix = billingCycle == 'Yearly' ? '/yr' : '/mo';
        return '$' + String.valueOf(amount.setScale(0)) + suffix;
    }

    private static String normalizeBillingCycle(String value) {
        String normalized = String.isBlank(value) ? '' : value.trim().toLowerCase();
        if (normalized == 'yearly' || normalized == 'annual' || normalized == 'year') {
            return 'Yearly';
        }
        return 'Monthly';
    }

    private static String normalizePaymentStatus(String value) {
        String normalized = String.isBlank(value) ? '' : value.trim().toLowerCase();
        if (normalized == 'paid') {
            return 'Paid';
        }
        if (normalized == 'failed') {
            return 'Failed';
        }
        return 'Paid';
    }

    private static String normalizeSubscriptionStatus(String value) {
        String normalized = String.isBlank(value) ? '' : value.trim().toLowerCase();
        if (normalized == 'inactive') {
            return 'Inactive';
        }
        if (normalized == 'expired') {
            return 'Expired';
        }
        if (normalized == 'cancelled' || normalized == 'canceled') {
            return 'Cancelled';
        }
        return 'Active';
    }

    private static Boolean isFeaturedPlan(Product2 row) {
        String code = row.ProductCode == null ? '' : row.ProductCode.toLowerCase();
        String name = row.Name == null ? '' : row.Name.toLowerCase();
        return code.contains('standard') || name.contains('standard');
    }

    private static List<String> resolveHighlights(String description) {
        List<String> output = new List<String>();
        if (String.isBlank(description)) {
            return output;
        }

        for (String line : description.split('\n')) {
            String cleaned = line == null ? '' : line.trim();
            while (cleaned.startsWith('-') || cleaned.startsWith('*')) {
                cleaned = cleaned.substring(1).trim();
            }
            if (!String.isBlank(cleaned)) {
                output.add(cleaned);
            }
            if (output.size() >= 4) {
                break;
            }
        }
        return output;
    }
}
