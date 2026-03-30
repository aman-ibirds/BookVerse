import { NavigationMixin } from 'lightning/navigation';
import { LightningElement, wire } from 'lwc';
import { getContents } from 'experience/cmsDeliveryApi';
import createSubscription from '@salesforce/apex/bvSubscriptionService.createSubscription';
import getActiveProducts from '@salesforce/apex/bvSubscriptionService.getActiveProducts';
import getSubscriptionPlans from '@salesforce/apex/bvSubscriptionService.getSubscriptionPlans';
import siteId from '@salesforce/site/Id';
import IS_GUEST from '@salesforce/user/isGuest';
import USER_ID from '@salesforce/user/Id';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { getFieldValue, getRecord } from 'lightning/uiRecordApi';
import USER_CONTACT_ID_FIELD from '@salesforce/schema/User.ContactId';
import USER_FIRST_NAME_FIELD from '@salesforce/schema/User.FirstName';
import USER_LAST_NAME_FIELD from '@salesforce/schema/User.LastName';
import USER_EMAIL_FIELD from '@salesforce/schema/User.Email';
import { MessageContext } from 'lightning/messageService';
import { publishSubscriptionChanged } from 'c/bvMessagingServices';
import { HOME_VALUE_ITEMS, NAMED_PAGES, resolveAssetUrl } from 'c/bvConstants';
import { bvHomeLabels } from 'c/bvLabels';

const USER_FIELDS = [USER_CONTACT_ID_FIELD, USER_FIRST_NAME_FIELD, USER_LAST_NAME_FIELD, USER_EMAIL_FIELD];

const READER_SECTIONS = [
  {
    id: 'mindset',
    title: 'Read for growth',
    description: 'Explore books that sharpen thinking, build better habits, and expand your perspective.'
  },
  {
    id: 'business',
    title: 'Read for work',
    description: 'Find practical business, leadership, and strategy titles ready to support your next move.'
  },
  {
    id: 'technology',
    title: 'Read for curiosity',
    description: 'Stay close to modern ideas in technology, security, and the future of digital work.'
  }
];

export default class BvPageHome extends NavigationMixin(LightningElement) {
  labels = bvHomeLabels;
  books = [];
  errorMessage;
  isLoading = true;
  planItems = [];
  valueItems = HOME_VALUE_ITEMS;
  readerSections = READER_SECTIONS;
  activeProducts = [];
  isSubscribing = false;
  isConfirmModalOpen = false;
  selectedPlan;

  @wire(MessageContext)
  messageContext;

  @wire(getRecord, { recordId: USER_ID, fields: USER_FIELDS })
  userRecord;

  connectedCallback() {
    this.loadSubscriptionPlans();
    this.loadActiveProducts();
  }

  @wire(getContents, {
    channelOrSiteId: siteId,
    contentTypeFQN: 'sfdc_cms__news',
    page: 0,
    pageSize: 8,
    includeContentBody: true
  })
  wiredBooks({ data, error }) {
    if (data) {
      const contents = data?.contents || [];
      const domainUrl = data?.channelSummary?.domainUrl;
      this.books = contents.map((item, index) => this.normalizeBook(item, index, domainUrl));
      this.errorMessage = null;
      this.isLoading = false;
      return;
    }

    if (error) {
      this.books = [];
      this.errorMessage = this.labels.emptyState;
      this.isLoading = false;
    }
  }

  normalizeBook(item, index, domainUrl) {
    const body = item?.contentBody || {};
    const excerpt =
      body?.excerpt ||
      this.stripHtml(body?.body).slice(0, 170) ||
      'Open this book to read the full summary and details.';

    return {
      id: item.contentKey || item.managedContentId || `book-${index}`,
      contentKey: item.contentKey,
      title: item.title || item.name || 'Untitled Book',
      imageUrl: resolveAssetUrl(body?.bannerImage?.url, domainUrl),
      excerpt,
      category: this.inferCategory(item)
    };
  }

  stripHtml(value) {
    return (value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  inferCategory(item) {
    const text = `${item?.title || ''} ${item?.contentBody?.body || ''}`.toLowerCase();

    if (text.includes('money') || text.includes('selling') || text.includes('business')) {
      return 'Business';
    }

    if (text.includes('developer') || text.includes('security') || text.includes('language model')) {
      return 'Technology';
    }

    return 'Featured Read';
  }

  get hasBooks() {
    return this.books.length > 0;
  }

  get showEmptyState() {
    return !this.isLoading && !this.hasBooks;
  }

  get emptyStateMessage() {
    return this.errorMessage || this.labels.emptyState;
  }

  get heroCount() {
    return this.books.length;
  }

  get featuredBookTitle() {
    return this.books[0]?.title || this.labels.heroTitle;
  }

  get spotlightBooks() {
    return this.books.slice(0, 3);
  }

  get hasSpotlightBooks() {
    return this.spotlightBooks.length > 0;
  }

  goBooks() {
    this.navigateNamedPage(NAMED_PAGES.books);
  }

  goRegister() {
    this.navigateNamedPage(NAMED_PAGES.register);
  }

  navigateNamedPage(name) {
    this[NavigationMixin.Navigate](
      {
        type: 'comm__namedPage',
        attributes: { name }
      },
      false
    );
  }

  openBook(event) {
    const contentKey = event.detail?.cardData?.contentKey;

    if (!contentKey) {
      return;
    }

    this[NavigationMixin.Navigate](
      {
        type: 'standard__managedContentPage',
        attributes: {
          contentTypeName: 'sfdc_cms__news',
          contentKey
        }
      },
      false
    );
  }

  handleSelectPlan(event) {
    if (this.isGuest) {
      this.goRegister();
      return;
    }

    this.selectedPlan = event?.detail?.cardData || null;
    this.isConfirmModalOpen = !!this.selectedPlan;
  }

  get isGuest() {
    return IS_GUEST;
  }

  async loadActiveProducts() {
    try {
      this.activeProducts = await getActiveProducts({ maxRows: 50 });
    } catch (error) {
      this.activeProducts = [];
    }
  }

  async loadSubscriptionPlans() {
    try {
      const rows = await getSubscriptionPlans({ maxRows: 20 });
      this.planItems = (rows || []).map((row) => this.normalizePlan(row));
    } catch (error) {
      this.planItems = [];
    }
  }

  normalizePlan(row) {
    return {
      id: row?.planKey || row?.productId,
      productId: row?.productId,
      title: row?.title || '',
      price: row?.price || '',
      amount: row?.amount,
      description: row?.description || '',
      highlights: Array.isArray(row?.highlights) ? row.highlights : [],
      billingCycle: row?.billingCycle || 'Monthly',
      featured: row?.featured === true
    };
  }

  parsePlanAmount(priceValue) {
    const parsed = Number((priceValue || '').replace(/[^0-9.]/g, ''));
    return Number.isFinite(parsed) ? parsed : null;
  }

  resolveProductId(planId) {
    if (!Array.isArray(this.activeProducts) || this.activeProducts.length === 0) {
      return null;
    }

    const normalizedPlan = (planId || '').toLowerCase();
    const matched = this.activeProducts.find((product) => {
      const productCode = (product.ProductCode || '').toLowerCase();
      const name = (product.Name || '').toLowerCase();
      return productCode.includes(normalizedPlan) || name.includes(normalizedPlan);
    });

    return matched?.Id || this.activeProducts[0]?.Id || null;
  }

  async subscribeSelectedPlan(plan) {
    const productId = plan?.productId || this.resolveProductId(plan?.id);

    if (!productId) {
      this.showToast(this.labels.subscribeErrorTitle, this.labels.subscribeMissingProduct, 'error');
      return;
    }

    this.isSubscribing = true;
    try {
      const createResult = await createSubscription({
        requestData: {
          userId: USER_ID,
          planKey: plan?.id,
          contactId: getFieldValue(this.userRecord.data, USER_CONTACT_ID_FIELD),
          contactFirstName: getFieldValue(this.userRecord.data, USER_FIRST_NAME_FIELD),
          contactLastName: getFieldValue(this.userRecord.data, USER_LAST_NAME_FIELD),
          contactEmail: getFieldValue(this.userRecord.data, USER_EMAIL_FIELD),
          productId,
          startDate: new Date().toISOString().slice(0, 10),
          billingCycle: plan?.billingCycle || 'Monthly',
          amount: plan?.amount ?? this.parsePlanAmount(plan?.price),
          autoRenew: true,
          paymentStatus: 'Paid',
          subscriptionStatus: 'Active'
        }
      });

      publishSubscriptionChanged(this.messageContext, {
        subscriptionId: createResult?.subscriptionId,
        planName: plan?.title,
        status: 'Active',
        userId: USER_ID
      });

      this.showToast(this.labels.subscribeSuccessTitle, this.labels.subscribeSuccessMessage, 'success');
      this.isConfirmModalOpen = false;
      this.selectedPlan = null;
    } catch (error) {
      this.showToast(this.labels.subscribeErrorTitle, this.extractErrorMessage(error), 'error');
    } finally {
      this.isSubscribing = false;
    }
  }

  closeConfirmModal() {
    this.isConfirmModalOpen = false;
    this.selectedPlan = null;
  }

  confirmSelectedPlan() {
    if (!this.selectedPlan || this.isSubscribing) {
      return;
    }
    this.subscribeSelectedPlan(this.selectedPlan);
  }

  get selectedPlanTitle() {
    return this.selectedPlan?.title || '';
  }

  get selectedPlanPrice() {
    return this.selectedPlan?.price || '';
  }

  get selectedPlanDescription() {
    return this.selectedPlan?.description || '';
  }

  get selectedPlanHighlights() {
    return this.selectedPlan?.highlights || [];
  }

  extractErrorMessage(error) {
    return error?.body?.message || error?.message || this.labels.subscribeErrorTitle;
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
