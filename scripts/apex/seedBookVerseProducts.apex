Id standardPricebookId = [SELECT Id, IsActive FROM Pricebook2 WHERE IsStandard = true LIMIT 1].Id;

Pricebook2 standardPb = [SELECT Id, IsActive FROM Pricebook2 WHERE Id = :standardPricebookId LIMIT 1];
if (!standardPb.IsActive) {
    standardPb.IsActive = true;
    update standardPb;
}

Map<String, Product2> desiredByCode = new Map<String, Product2>{
    'starter-monthly' => new Product2(
        Name = 'BookVerse Starter',
        ProductCode = 'starter-monthly',
        Family = 'Monthly',
        Description = '- 3 books each month\n- Mobile reading\n- Weekly staff picks',
        IsActive = true
    ),
    'standard-monthly' => new Product2(
        Name = 'BookVerse Standard',
        ProductCode = 'standard-monthly',
        Family = 'Monthly',
        Description = '- Unlimited standard catalog\n- Save favorites\n- Sync reading progress across devices',
        IsActive = true
    ),
    'premium-yearly' => new Product2(
        Name = 'BookVerse Premium',
        ProductCode = 'premium-yearly',
        Family = 'Yearly',
        Description = '- Premium titles included\n- Early access releases\n- Priority support',
        IsActive = true
    )
};

Map<String, Product2> existingByCode = new Map<String, Product2>();
for (Product2 row : [
    SELECT Id, ProductCode
    FROM Product2
    WHERE ProductCode IN :desiredByCode.keySet()
]) {
    existingByCode.put(row.ProductCode, row);
}

List<Product2> productsToInsert = new List<Product2>();
List<Product2> productsToUpdate = new List<Product2>();
for (String code : desiredByCode.keySet()) {
    Product2 desired = desiredByCode.get(code);
    Product2 existing = existingByCode.get(code);
    if (existing == null) {
        productsToInsert.add(desired);
    } else {
        desired.Id = existing.Id;
        productsToUpdate.add(desired);
    }
}

if (!productsToInsert.isEmpty()) {
    insert productsToInsert;
}
if (!productsToUpdate.isEmpty()) {
    update productsToUpdate;
}

Map<String, Decimal> priceByCode = new Map<String, Decimal>{
    'starter-monthly' => 9,
    'standard-monthly' => 19,
    'premium-yearly' => 199
};

Set<Id> productIds = new Set<Id>();
for (Product2 productRow : [
    SELECT Id
    FROM Product2
    WHERE ProductCode IN :priceByCode.keySet()
]) {
    productIds.add(productRow.Id);
}

Map<Id, PricebookEntry> existingPbeByProductId = new Map<Id, PricebookEntry>();
for (PricebookEntry row : [
    SELECT Id, Product2Id, UnitPrice, IsActive
    FROM PricebookEntry
    WHERE Pricebook2Id = :standardPricebookId
      AND Product2Id IN :productIds
]) {
    existingPbeByProductId.put(row.Product2Id, row);
}

List<PricebookEntry> pbeToUpsert = new List<PricebookEntry>();
for (Product2 productRow : [
    SELECT Id, ProductCode
    FROM Product2
    WHERE ProductCode IN :priceByCode.keySet()
]) {
    Decimal price = priceByCode.get(productRow.ProductCode);
    PricebookEntry existingRow = existingPbeByProductId.get(productRow.Id);
    if (existingRow == null) {
        pbeToUpsert.add(new PricebookEntry(
            Pricebook2Id = standardPricebookId,
            Product2Id = productRow.Id,
            UnitPrice = price,
            IsActive = true
        ));
    } else {
        existingRow.UnitPrice = price;
        existingRow.IsActive = true;
        pbeToUpsert.add(existingRow);
    }
}

if (!pbeToUpsert.isEmpty()) {
    upsert pbeToUpsert;
}

System.debug('BookVerse products seeded/updated: ' + desiredByCode.size());
