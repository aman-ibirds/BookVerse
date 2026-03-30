import { NavigationMixin, CurrentPageReference } from 'lightning/navigation';
import { LightningElement, wire } from 'lwc';
import { getContents } from 'experience/cmsDeliveryApi';
import siteId from '@salesforce/site/Id';
import { BOOKS_PAGE, NAMED_PAGES, resolveAssetUrl } from 'c/bvConstants';

export default class BvPageBooks extends NavigationMixin(LightningElement) {
  books = [];
  errorMessage;
  isLoading = true;
  searchTerm = '';
  selectedCategory = 'all';
  sortValue = 'featured';
  currentPage = 1;

  @wire(CurrentPageReference)
  wiredPageReference(pageRef) {
    const state = pageRef?.state || {};
    const incomingSearch =
      BOOKS_PAGE.searchParams.map((key) => state[key]).find((value) => typeof value === 'string' && value.trim()) || '';

    this.searchTerm = incomingSearch;
    this.currentPage = 1;
  }

  @wire(getContents, {
    channelOrSiteId: siteId,
    contentTypeFQN: 'sfdc_cms__news',
    page: 0,
    pageSize: 50,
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
      this.errorMessage = 'Books could not be loaded right now.';
      this.isLoading = false;
    }
  }

  normalizeBook(item, index, domainUrl) {
    const body = item?.contentBody || {};
    return {
      id: item.contentKey || item.managedContentId || `book-${index}`,
      contentKey: item.contentKey,
      title: item.title || item.name || 'Untitled Book',
      imageUrl: resolveAssetUrl(body?.bannerImage?.url, domainUrl),
      excerpt: body?.excerpt || this.stripHtml(body?.body).slice(0, 170) || 'Open this book to explore more.',
      category: this.inferCategory(item),
      publishedDate: item?.publishedDate || item?.lastModifiedDate || item?.contentUpdatedDate || null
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

    if (text.includes('mind') || text.includes('psychology')) {
      return 'Personal Growth';
    }

    return 'General';
  }

  get categoryOptions() {
    const options = [...new Set(this.books.map((book) => book.category))].sort();
    return [{ label: 'All Categories', value: 'all' }, ...options.map((category) => ({ label: category, value: category }))];
  }

  get sortOptions() {
    return BOOKS_PAGE.sortOptions;
  }

  get filteredBooks() {
    const term = this.searchTerm.trim().toLowerCase();

    return this.books.filter((book) => {
      const matchesCategory = this.selectedCategory === 'all' || book.category === this.selectedCategory;
      const matchesSearch =
        !term ||
        `${book.title} ${book.excerpt} ${book.category}`.toLowerCase().includes(term);

      return matchesCategory && matchesSearch;
    });
  }

  get sortedBooks() {
    const items = [...this.filteredBooks];

    switch (this.sortValue) {
      case 'title-asc':
        return items.sort((a, b) => a.title.localeCompare(b.title));
      case 'title-desc':
        return items.sort((a, b) => b.title.localeCompare(a.title));
      case 'newest':
        return items.sort((a, b) => new Date(b.publishedDate || 0) - new Date(a.publishedDate || 0));
      default:
        return items.sort((a, b) => a.title.localeCompare(b.title));
    }
  }

  get pageSize() {
    return BOOKS_PAGE.pageSize;
  }

  get totalPages() {
    return Math.max(1, Math.ceil(this.sortedBooks.length / this.pageSize));
  }

  get paginatedBooks() {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.sortedBooks.slice(start, start + this.pageSize);
  }

  get pageSummary() {
    return `Page ${this.currentPage} of ${this.totalPages}`;
  }

  get resultSummary() {
    const total = this.sortedBooks.length;
    return `${total} book${total === 1 ? '' : 's'} found`;
  }

  get hasResults() {
    return this.paginatedBooks.length > 0;
  }

  get showEmptyState() {
    return !this.isLoading && !this.hasResults;
  }

  get emptyStateMessage() {
    return this.errorMessage || 'No books match the current search and filter selection.';
  }

  get disablePrevious() {
    return this.currentPage <= 1;
  }

  get disableNext() {
    return this.currentPage >= this.totalPages;
  }

  handleSearchChange(event) {
    this.searchTerm = event.detail?.value ?? event.target?.value ?? '';
    this.currentPage = 1;
  }

  handleCategoryChange(event) {
    this.selectedCategory = event.detail.value;
    this.currentPage = 1;
  }

  handleSortChange(event) {
    this.sortValue = event.detail.value;
    this.currentPage = 1;
  }

  handlePrevious() {
    if (!this.disablePrevious) {
      this.currentPage -= 1;
    }
  }

  handleNext() {
    if (!this.disableNext) {
      this.currentPage += 1;
    }
  }

  handleOpenBook(event) {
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

  handleGoRegister() {
    this[NavigationMixin.Navigate](
      {
        type: 'comm__namedPage',
        attributes: { name: NAMED_PAGES.register }
      },
      false
    );
  }
}