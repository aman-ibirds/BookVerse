export const SUPPORTED_LOCALES = ['en', 'es', 'fr'];
export const DEFAULT_LOCALE = 'en';

export const ROUTES = {
  login: '/login',
  logout: '/secur/logout.jsp',
  home: '/'
};

export const NAMED_PAGES = {
  home: 'Home',
  books: 'Books__c',
  register: 'Register',
  profile: 'Profile__c',
  forgotPassword: 'Forgot_Password'
};

export const CMS_KEYS = {
  logo: 'MCANJT6RPUQ5AFBALAJHADJD2DWY',
  booksCollection: 'MCDRUKWBQ7ANGQLOOJRT35YCI7LM'
};

export const USER_PROFILE = {
  acceptedAvatarFormats: '.png,.jpg,.jpeg,.gif',
  fileUploadLabel: 'Upload Profile Picture',
  fileUploadTitle: 'BookVerse profile image',
  guestMessage: 'Sign in to view and edit your BookVerse profile.',
  readerBadge: 'BookVerse reader profile',
  uploadHelpText: 'Choose a clear photo so your account is easy to recognize.'
};

export const HOME_PLAN_ITEMS = [
  {
    id: 'starter',
    title: 'Starter Reader',
    price: '$9/mo',
    description: 'Perfect for casual readers who want a curated set of books every month.',
    highlights: ['3 books each month', 'Mobile reading access', 'Weekly staff picks']
  },
  {
    id: 'standard',
    title: 'Standard Reader',
    price: '$19/mo',
    description: 'Best for active readers who want more choice and uninterrupted reading time.',
    highlights: ['Unlimited standard catalog', 'Save favorites', 'Cross-device progress sync'],
    featured: true
  },
  {
    id: 'premium',
    title: 'Premium Reader',
    price: '$29/mo',
    description: 'Unlock premium releases and build a richer digital library for serious reading goals.',
    highlights: ['Premium titles included', 'Early access releases', 'Offline reading packs']
  }
];

export const HOME_VALUE_ITEMS = [
  {
    id: 'discover',
    title: 'Read from a live catalog',
    description: 'Your home page surfaces real published CMS books, so every featured card is ready to open and read.'
  },
  {
    id: 'subscribe',
    title: 'Plans built for readers',
    description: 'Visitors can understand the subscription value immediately and move into the register flow with confidence.'
  },
  {
    id: 'experience',
    title: 'Built for Experience Cloud',
    description: 'The page keeps the Salesforce-native look while feeling more polished, product-led, and conversion-focused.'
  }
];

export const BOOKS_PAGE = {
  pageSize: 6,
  searchParams: ['term', 'q'],
  sortOptions: [
    { label: 'Featured First', value: 'featured' },
    { label: 'Title A-Z', value: 'title-asc' },
    { label: 'Title Z-A', value: 'title-desc' },
    { label: 'Newest First', value: 'newest' }
  ]
};

export function resolveAssetUrl(relativeUrl, domainUrl) {
  if (!relativeUrl) {
    return null;
  }

  if (/^https?:\/\//i.test(relativeUrl)) {
    return relativeUrl;
  }

  const baseUrl = domainUrl || window?.location?.origin;

  if (!baseUrl) {
    return relativeUrl;
  }

  try {
    const origin = new URL(baseUrl).origin;
    return new URL(relativeUrl, origin).toString();
  } catch (error) {
    return relativeUrl;
  }
}

export function isDefaultUserPhotoUrl(url) {
  if (!url) {
    return true;
  }

  return /\/profilephoto\/005\//i.test(url);
}

export function getFileDownloadUrl(documentId) {
  return resolveAssetUrl(documentId ? `/sfsites/c/sfc/servlet.shepherd/document/download/${documentId}` : null);
}
