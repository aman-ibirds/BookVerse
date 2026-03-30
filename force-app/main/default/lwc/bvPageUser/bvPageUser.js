import { LightningElement, wire } from 'lwc';
import { getFieldValue, getRecord, notifyRecordUpdateAvailable, updateRecord } from 'lightning/uiRecordApi';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { MessageContext } from 'lightning/messageService';
import getCurrentSubscription from '@salesforce/apex/bvSubscriptionService.getCurrentSubscription';
import getCurrentUserAvatarUrl from '@salesforce/apex/bvUserProfileService.getCurrentUserAvatarUrl';
import USER_ID from '@salesforce/user/Id';
import IS_GUEST from '@salesforce/user/isGuest';
import USER_ID_FIELD from '@salesforce/schema/User.Id';
import USER_FIRST_NAME_FIELD from '@salesforce/schema/User.FirstName';
import USER_LAST_NAME_FIELD from '@salesforce/schema/User.LastName';
import USER_NAME_FIELD from '@salesforce/schema/User.Name';
import USER_EMAIL_FIELD from '@salesforce/schema/User.Email';
import USER_USERNAME_FIELD from '@salesforce/schema/User.Username';
import USER_PHONE_FIELD from '@salesforce/schema/User.Phone';
import USER_SMALL_PHOTO_FIELD from '@salesforce/schema/User.SmallPhotoUrl';
import USER_CONTACT_ID_FIELD from '@salesforce/schema/User.ContactId';
import {
  BV_SUBSCRIPTION_EVENT_TYPES,
  publishProfileAvatarChanged,
  subscribeSubscriptionChanged,
  unsubscribeFromChannel
} from 'c/bvMessagingServices';
import { bvUserLabels } from 'c/bvLabels';
import { getFileDownloadUrl, isDefaultUserPhotoUrl, resolveAssetUrl, USER_PROFILE } from 'c/bvConstants';

const USER_FIELDS = [
  USER_ID_FIELD,
  USER_FIRST_NAME_FIELD,
  USER_LAST_NAME_FIELD,
  USER_NAME_FIELD,
  USER_EMAIL_FIELD,
  USER_USERNAME_FIELD,
  USER_PHONE_FIELD,
  USER_SMALL_PHOTO_FIELD,
  USER_CONTACT_ID_FIELD
];

export default class BvPageUser extends LightningElement {
  labels = bvUserLabels;
  formState = {
    firstName: '',
    lastName: '',
    email: '',
    phone: ''
  };

  userRecord;
  subscriptionSummary;
  loadError;
  isSaving = false;

  uploadedAvatarName;
  uploadedAvatarUrl;
  persistedAvatarUrl;
  subscriptionMessageRef;

  @wire(MessageContext)
  messageContext;

  @wire(getRecord, { recordId: USER_ID, fields: USER_FIELDS })
  wiredUser({ data, error }) {
    if (data) {
      this.userRecord = data;
      this.formState = {
        firstName: getFieldValue(data, USER_FIRST_NAME_FIELD) || '',
        lastName: getFieldValue(data, USER_LAST_NAME_FIELD) || '',
        email: getFieldValue(data, USER_EMAIL_FIELD) || '',
        phone: getFieldValue(data, USER_PHONE_FIELD) || ''
      };
      this.loadError = null;
      return;
    }

    if (error) {
      this.loadError = this.labels.profileLoadError;
    }
  }

  connectedCallback() {
    this.loadSubscriptionSummary();
    this.loadCurrentUserAvatar();
    this.initializeSubscriptionEvents();
  }

  renderedCallback() {
    this.initializeSubscriptionEvents();
  }

  disconnectedCallback() {
    unsubscribeFromChannel(this.subscriptionMessageRef);
    this.subscriptionMessageRef = null;
  }

  get isGuest() {
    return IS_GUEST;
  }

  get guestMessage() {
    return USER_PROFILE.guestMessage;
  }

  get hasUserRecord() {
    return !!this.userRecord;
  }

  get displayName() {
    return getFieldValue(this.userRecord, USER_NAME_FIELD) || this.labels.displayNameFallback;
  }

  get username() {
    return getFieldValue(this.userRecord, USER_USERNAME_FIELD) || '';
  }

  get phoneDisplay() {
    return this.formState.phone || this.labels.addPhone;
  }

  get avatarUrl() {
    if (this.uploadedAvatarUrl) {
      return this.uploadedAvatarUrl;
    }

    if (this.persistedAvatarUrl) {
      return this.persistedAvatarUrl;
    }

    const photoUrl = resolveAssetUrl(getFieldValue(this.userRecord, USER_SMALL_PHOTO_FIELD));
    return isDefaultUserPhotoUrl(photoUrl) ? null : photoUrl;
  }

  get avatarUploadRecordId() {
    return getFieldValue(this.userRecord, USER_CONTACT_ID_FIELD) || USER_ID;
  }

  get avatarUploadDisabled() {
    return !this.avatarUploadRecordId;
  }

  get uploadLabel() {
    return USER_PROFILE.fileUploadLabel;
  }

  get acceptedAvatarFormats() {
    return USER_PROFILE.acceptedAvatarFormats;
  }

  get uploadHelpText() {
    return this.uploadedAvatarName
      ? `${USER_PROFILE.uploadHelpText} Latest upload: ${this.uploadedAvatarName}.`
      : USER_PROFILE.uploadHelpText;
  }

  get readerBadge() {
    return USER_PROFILE.readerBadge;
  }

  get hasSubscription() {
    return !!this.subscriptionSummary?.subscriptionId;
  }

  get subscriptionId() {
    return this.subscriptionSummary?.subscriptionId;
  }

  get subscriptionPlanName() {
    return this.subscriptionSummary?.planName || this.labels.noActivePlan;
  }

  get subscriptionStatus() {
    return this.subscriptionSummary?.status || this.labels.notActive;
  }

  get subscriptionBillingCycle() {
    return this.subscriptionSummary?.billingCycle || '-';
  }

  get subscriptionPaymentStatus() {
    return this.subscriptionSummary?.paymentStatus || '-';
  }

  get subscriptionRenewalDate() {
    const value = this.subscriptionSummary?.endDate;
    return value ? new Date(value).toLocaleDateString() : '-';
  }

  get subscriptionAmountLabel() {
    const value = this.subscriptionSummary?.amount;
    if (value === null || value === undefined) {
      return '-';
    }

    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value);
  }

  get profileHighlights() {
    return [
      { id: 'library-pace', title: this.labels.highlight1Title, description: this.labels.highlight1Body },
      { id: 'membership', title: this.labels.highlight2Title, description: this.labels.highlight2Body },
      { id: 'support-ready', title: this.labels.highlight3Title, description: this.labels.highlight3Body }
    ];
  }

  get membershipMetrics() {
    return [
      { id: 'plan', label: this.labels.metricPlan, value: this.subscriptionPlanName },
      { id: 'amount', label: this.labels.metricAmount, value: this.subscriptionAmountLabel },
      { id: 'billing', label: this.labels.metricBilling, value: this.subscriptionBillingCycle },
      { id: 'payment', label: this.labels.metricPayment, value: this.subscriptionPaymentStatus }
    ];
  }

  initializeSubscriptionEvents() {
    if (this.subscriptionMessageRef || !this.messageContext) {
      return;
    }

    this.subscriptionMessageRef = subscribeSubscriptionChanged(this.messageContext, (message) => {
      if (message?.eventType === BV_SUBSCRIPTION_EVENT_TYPES.PROFILE_AVATAR_CHANGED) {
        this.loadCurrentUserAvatar();
        return;
      }

      this.loadSubscriptionSummary();
    });
  }

  async loadCurrentUserAvatar() {
    if (this.isGuest) {
      this.persistedAvatarUrl = null;
      return;
    }

    try {
      const avatarUrl = await getCurrentUserAvatarUrl();
      this.persistedAvatarUrl = resolveAssetUrl(avatarUrl);
    } catch (error) {
      this.persistedAvatarUrl = null;
    }
  }

  async loadSubscriptionSummary() {
    if (this.isGuest) {
      this.subscriptionSummary = null;
      return;
    }

    try {
      this.subscriptionSummary = await getCurrentSubscription({ userId: USER_ID });
    } catch (error) {
      this.subscriptionSummary = null;
    }
  }

  handleInputChange(event) {
    const { name, value } = event.target;
    this.formState = {
      ...this.formState,
      [name]: value
    };
  }

  async handleSave() {
    this.isSaving = true;

    try {
      await updateRecord({
        fields: {
          [USER_ID_FIELD.fieldApiName]: USER_ID,
          [USER_FIRST_NAME_FIELD.fieldApiName]: this.formState.firstName,
          [USER_LAST_NAME_FIELD.fieldApiName]: this.formState.lastName,
          [USER_EMAIL_FIELD.fieldApiName]: this.formState.email,
          [USER_PHONE_FIELD.fieldApiName]: this.formState.phone
        }
      });

      await notifyRecordUpdateAvailable([{ recordId: USER_ID }]);
      this.showToast(this.labels.toastProfileUpdatedTitle, this.labels.toastProfileUpdatedMessage, 'success');
    } catch (error) {
      this.showToast(this.labels.toastProfileSaveFailedTitle, this.extractErrorMessage(error), 'error');
    } finally {
      this.isSaving = false;
    }
  }

  handleAvatarUploadFinished(event) {
    const uploadedFile = event.detail.files?.[0];
    if (!uploadedFile?.documentId) {
      this.showToast(this.labels.toastImageInfoTitle, this.labels.toastImageInfoMessage, 'info');
      return;
    }

    this.uploadedAvatarName = uploadedFile.name || this.labels.uploadedImageDefaultName;
    this.uploadedAvatarUrl = getFileDownloadUrl(uploadedFile.documentId);
    this.loadCurrentUserAvatar();
    publishProfileAvatarChanged(this.messageContext, { userId: USER_ID });
    this.showToast(this.labels.toastImageUploadedTitle, this.labels.toastImageUploadedMessage, 'success');
  }

  extractErrorMessage(error) {
    return (
      error?.body?.output?.errors?.[0]?.message ||
      error?.body?.message ||
      error?.message ||
      this.labels.genericError
    );
  }

  showToast(title, message, variant) {
    this.dispatchEvent(
      new ShowToastEvent({
        title,
        message,
        variant
      })
    );
  }
}
