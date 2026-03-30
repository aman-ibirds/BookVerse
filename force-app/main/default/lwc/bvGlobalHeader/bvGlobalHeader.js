import { NavigationMixin } from 'lightning/navigation';
import { LightningElement, wire } from 'lwc';
import { getContent } from 'experience/cmsDeliveryApi';
import { getRecord } from 'lightning/uiRecordApi';
import { MessageContext } from 'lightning/messageService';
import getCurrentSubscription from '@salesforce/apex/bvSubscriptionService.getCurrentSubscription';
import getCurrentUserAvatarUrl from '@salesforce/apex/bvUserProfileService.getCurrentUserAvatarUrl';
import siteId from '@salesforce/site/Id';
import USER_ID from '@salesforce/user/Id';
import IS_GUEST from '@salesforce/user/isGuest';
import { BV_SUBSCRIPTION_EVENT_TYPES, subscribeSubscriptionChanged, unsubscribeFromChannel } from 'c/bvMessagingServices';
import { CMS_KEYS, NAMED_PAGES, isDefaultUserPhotoUrl, resolveAssetUrl } from 'c/bvConstants';
import { bvCommonLabels } from 'c/bvLabels';

const USER_FIELDS = ['User.Name', 'User.FirstName', 'User.LastName', 'User.SmallPhotoUrl'];
const SEARCH_PAGE_URL = '/books';
const DESKTOP_NAV_ITEMS = [
  { id: 'home', label: bvCommonLabels.navHome, type: 'namedPage', target: NAMED_PAGES.home },
  {
    id: 'library',
    label: bvCommonLabels.navLibrary,
    children: [
      { id: 'library-all', label: bvCommonLabels.navAllBooks, type: 'namedPage', target: NAMED_PAGES.books },
      { id: 'library-new', label: bvCommonLabels.navNewArrivals, type: 'url', url: '/home#catalog' },
      { id: 'library-rated', label: bvCommonLabels.navTopRated, type: 'url', url: '/home#catalog' }
    ]
  },
  {
    id: 'genres',
    label: bvCommonLabels.navGenres,
    children: [
      { id: 'genre-fantasy', label: bvCommonLabels.navFantasy, type: 'url', url: '/home#genres' },
      { id: 'genre-mystery', label: bvCommonLabels.navMystery, type: 'url', url: '/home#genres' },
      { id: 'genre-romance', label: bvCommonLabels.navRomance, type: 'url', url: '/home#genres' },
      { id: 'genre-business', label: bvCommonLabels.navBusiness, type: 'url', url: '/home#genres' }
    ]
  },
  {
    id: 'plans',
    label: bvCommonLabels.navSubscriptions,
    children: [
      { id: 'plan-starter', label: bvCommonLabels.navStarterPlan, type: 'namedPage', target: NAMED_PAGES.register },
      { id: 'plan-standard', label: bvCommonLabels.navStandardPlan, type: 'namedPage', target: NAMED_PAGES.register },
      { id: 'plan-premium', label: bvCommonLabels.navPremiumPlan, type: 'namedPage', target: NAMED_PAGES.register }
    ]
  },
  {
    id: 'community',
    label: bvCommonLabels.navCommunity,
    children: [
      { id: 'community-club', label: bvCommonLabels.navReaderClub, type: 'url', url: '/home#community' },
      { id: 'community-reviews', label: bvCommonLabels.navReviews, type: 'url', url: '/home#community' }
    ]
  },
  {
    id: 'support',
    label: bvCommonLabels.navSupport,
    children: [
      { id: 'support-help', label: bvCommonLabels.navHelpCenter, type: 'namedPage', target: NAMED_PAGES.forgotPassword },
      { id: 'support-contact', label: bvCommonLabels.navContact, type: 'url', url: '/home#support' }
    ]
  }
];
const UTILITY_LINKS = [
  { id: 'utility-home', label: bvCommonLabels.navHome, type: 'namedPage', target: NAMED_PAGES.home },
  { id: 'utility-books', label: bvCommonLabels.navAllBooks, type: 'namedPage', target: NAMED_PAGES.books },
  { id: 'utility-plans', label: bvCommonLabels.navSubscriptions, type: 'namedPage', target: NAMED_PAGES.register }
];

export default class BvGlobalHeader extends NavigationMixin(LightningElement) {
  isMobileOpen = false;
  isUserMenuOpen = false;
  logoContentId = CMS_KEYS.logo;
  menuItems = [];
  searchTerm = '';
  userName;
  userFirstName;
  userLastName;
  userAvatar;
  subscriptionSummary;
  subscriptionMessageRef;

  @wire(MessageContext)
  messageContext;

  labels = {
    bookVerse: bvCommonLabels.bookVerse,
    home: bvCommonLabels.navHome,
    books: bvCommonLabels.navBooks,
    login: bvCommonLabels.login,
    signUp: bvCommonLabels.signUp,
    searchPlaceholder: bvCommonLabels.searchPlaceholder,
    searchIcon: bvCommonLabels.searchIcon,
    logoAlt: bvCommonLabels.logoAlt,
    headerTagline: bvCommonLabels.headerTagline,
    menuToggle: bvCommonLabels.menuToggle,
    allBooks: bvCommonLabels.navAllBooks,
    subscriptions: bvCommonLabels.navSubscriptions,
    myLibrary: bvCommonLabels.navMyLibrary,
    searchGo: bvCommonLabels.searchGo,
    profile: bvCommonLabels.profile,
    logout: bvCommonLabels.logout,
    closeNavigation: bvCommonLabels.closeNavigation,
    expandSection: bvCommonLabels.expandSection,
    defaultAvatarAlt: bvCommonLabels.defaultAvatarAlt
  };

  logoUrl;
  utilityLinks = UTILITY_LINKS;

  get isLoggedIn() {
    return !IS_GUEST;
  }

  get userDisplayName() {
    return this.userName || bvCommonLabels.userFallbackName;
  }

  get accountSubtitle() {
    if (this.subscriptionSummary?.planName) {
      return `${this.subscriptionSummary.planName} (${this.subscriptionSummary.status || bvCommonLabels.activeStatus})`;
    }
    return bvCommonLabels.noActiveSubscription;
  }

  get hasUserAvatar() {
    return !!this.userAvatar && !isDefaultUserPhotoUrl(this.userAvatar);
  }

  get userInitials() {
    const firstInitial = this.userFirstName?.trim()?.charAt(0) || '';
    const lastInitial = this.userLastName?.trim()?.charAt(0) || '';
    const initials = `${firstInitial}${lastInitial}`.toUpperCase();

    if (initials) {
      return initials;
    }

    return this.userDisplayName.trim().charAt(0).toUpperCase() || bvCommonLabels.userInitialFallback;
  }

  get mobileMenuIcon() {
    return this.isMobileOpen ? 'utility:close' : 'utility:rows';
  }

  get mobileMenuAlternativeText() {
    return this.isMobileOpen ? this.labels.closeNavigation : this.labels.menuToggle;
  }

  get userDropdownClass() {
    return `dropdown user-dropdown${this.isUserMenuOpen ? ' is-open' : ''}`;
  }

  @wire(getRecord, { recordId: USER_ID, fields: USER_FIELDS })
  wiredUser({ data }) {
    if (!data) {
      return;
    }

    this.userName = data.fields.Name.value;
    this.userFirstName = data.fields.FirstName?.value || '';
    this.userLastName = data.fields.LastName?.value || '';
    this.userAvatar = resolveAssetUrl(data.fields.SmallPhotoUrl.value);
  }

  @wire(getContent, { channelOrSiteId: siteId, contentKeyOrId: '$logoContentId' })
  wiredLogo({ data }) {
    if (!data) {
      return;
    }

    const relativeUrl = data?.contentBody?.['sfdc_cms:media']?.url;
    const domainUrl = data?.channelSummary?.domainUrl;
    this.logoUrl = resolveAssetUrl(relativeUrl, domainUrl);
  }

  handleDocumentClick = (event) => {
    const clickPath = event.composedPath ? event.composedPath() : [];
    const clickedInside = clickPath.includes(this.template.host);

    if (!clickedInside) {
      this.isUserMenuOpen = false;
    }
  };

  connectedCallback() {
    this.menuItems = this.decorateMenu(this.buildMenu());
    document.addEventListener('click', this.handleDocumentClick);
    this.syncPageScrollState();
    this.loadCurrentSubscription();
    this.loadCurrentUserAvatar();
    this.initializeSubscriptionEvents();
  }

  disconnectedCallback() {
    document.removeEventListener('click', this.handleDocumentClick);
    document.body.classList.remove('bv-mobile-menu-open');
    document.documentElement.classList.remove('bv-mobile-menu-open');
    unsubscribeFromChannel(this.subscriptionMessageRef);
    this.subscriptionMessageRef = null;
  }

  renderedCallback() {
    this.initializeSubscriptionEvents();
  }

  toggleUserMenu(event) {
    event.stopPropagation();
    this.isUserMenuOpen = !this.isUserMenuOpen;
  }

  handleSearchChange(event) {
    this.searchTerm = event.target.value;
  }

  handleSearchKeydown(event) {
    if (event.key === 'Enter') {
      this.handleSearch();
    }
  }

  handleSearch() {
    const term = this.searchTerm.trim();
    const url = term ? `${SEARCH_PAGE_URL}?term=${encodeURIComponent(term)}` : SEARCH_PAGE_URL;

    this[NavigationMixin.Navigate](
      {
        type: 'standard__webPage',
        attributes: { url }
      },
      false
    );

    this.isMobileOpen = false;
    this.syncPageScrollState();
  }

  handleProfile() {
    this[NavigationMixin.Navigate]({
      type: 'comm__namedPage',
      attributes: { name: NAMED_PAGES.profile }
    });
    this.isUserMenuOpen = false;
    this.isMobileOpen = false;
    this.syncPageScrollState();
  }

  async loadCurrentSubscription() {
    if (!this.isLoggedIn) {
      this.subscriptionSummary = null;
      return;
    }

    try {
      this.subscriptionSummary = await getCurrentSubscription({ userId: USER_ID });
    } catch (error) {
      this.subscriptionSummary = null;
    }
  }

  async loadCurrentUserAvatar() {
    if (!this.isLoggedIn) {
      this.userAvatar = null;
      return;
    }

    try {
      const avatarUrl = await getCurrentUserAvatarUrl();
      if (avatarUrl) {
        this.userAvatar = resolveAssetUrl(avatarUrl);
      }
    } catch (error) {
      // Keep existing avatar fallback when file lookup fails.
    }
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

      this.loadCurrentSubscription();
    });
  }

  handleLogout() {
    this.isUserMenuOpen = false;
    this.isMobileOpen = false;
    this.syncPageScrollState();
    this[NavigationMixin.Navigate]({
      type: 'comm__loginPage',
      attributes: { actionName: 'logout' }
    });
  }

  get hasLogo() {
    return !!this.logoUrl;
  }

  buildMenu() {
    return DESKTOP_NAV_ITEMS;
  }

  decorateMenu(items) {
    return items.map((item) => {
      const children = item.children ? this.decorateMenu(item.children) : [];
      return {
        ...item,
        hasChildren: children.length > 0,
        openMobile: false,
        mobileIcon: 'utility:chevronright',
        children
      };
    });
  }

  toggleMobileMenu() {
    this.isMobileOpen = !this.isMobileOpen;
    this.isUserMenuOpen = false;
    if (!this.isMobileOpen) {
      this.menuItems = this.decorateMenu(this.buildMenu());
    }
    this.syncPageScrollState();
  }

  toggleItem(event) {
    const id = event.currentTarget.dataset.id;
    this.menuItems = this.toggleItemState(this.menuItems, id);
  }

  toggleItemState(items, id) {
    return items.map((item) => {
      if (item.id === id && item.hasChildren) {
        const open = !item.openMobile;
        return { ...item, openMobile: open, mobileIcon: open ? 'utility:chevrondown' : 'utility:chevronright' };
      }
      if (item.hasChildren) {
        return { ...item, children: this.toggleItemState(item.children, id) };
      }
      return item;
    });
  }

  handleNavigate(event) {
    event.preventDefault();
    const type = event.currentTarget.dataset.type;
    const target = event.currentTarget.dataset.target;
    const url = event.currentTarget.dataset.url;

    if (type === 'namedPage' && target) {
      this[NavigationMixin.Navigate](
        {
          type: 'comm__namedPage',
          attributes: { name: target }
        },
        false
      );
    }

    if (type === 'url' && url) {
      this[NavigationMixin.Navigate](
        {
          type: 'standard__webPage',
          attributes: { url }
        },
        false
      );
    }

    this.isMobileOpen = false;
    this.isUserMenuOpen = false;
    this.syncPageScrollState();
  }

  syncPageScrollState() {
    const method = this.isMobileOpen ? 'add' : 'remove';
    document.body.classList[method]('bv-mobile-menu-open');
    document.documentElement.classList[method]('bv-mobile-menu-open');
  }
}
