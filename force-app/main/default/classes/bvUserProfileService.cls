public with sharing class bvUserProfileService {
    @AuraEnabled(cacheable=true)
    public static String getCurrentUserAvatarUrl() {
        Id currentUserId = UserInfo.getUserId();
        if (currentUserId == null) {
            return null;
        }

        User currentUser = [
            SELECT ContactId
            FROM User
            WHERE Id = :currentUserId
            LIMIT 1
        ];

        Set<Id> linkedEntityIds = new Set<Id>{ currentUserId };
        if (currentUser.ContactId != null) {
            linkedEntityIds.add(currentUser.ContactId);
        }

        List<ContentDocumentLink> links = [
            SELECT ContentDocumentId, ContentDocument.LastModifiedDate, ContentDocument.LatestPublishedVersionId
            FROM ContentDocumentLink
            WHERE LinkedEntityId IN :linkedEntityIds
            ORDER BY ContentDocument.LastModifiedDate DESC
            LIMIT 1
        ];

        if (links.isEmpty() || links[0].ContentDocumentId == null) {
            return null;
        }

        Id versionId = links[0].ContentDocument.LatestPublishedVersionId;
        if (versionId != null) {
            return '/sfsites/c/sfc/servlet.shepherd/version/download/' + versionId;
        }

        return '/sfsites/c/sfc/servlet.shepherd/document/download/' + links[0].ContentDocumentId;
    }
}
