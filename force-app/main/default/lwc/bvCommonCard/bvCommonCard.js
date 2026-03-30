import { LightningElement, api } from 'lwc';

export default class BvCommonCard extends LightningElement {
  @api cardType = 'feature';
  @api cardData;
  @api actionLabel = 'Open';

  get isBook() {
    return this.cardType === 'book';
  }

  get isPlan() {
    return this.cardType === 'plan';
  }

  get isFeature() {
    return this.cardType === 'feature';
  }

  get cardClass() {
    if (this.isPlan) {
      return this.cardData?.featured ? 'plan-card featured' : 'plan-card';
    }

    if (this.isBook) {
      return 'book-card';
    }

    return 'feature-card';
  }

  get buttonVariant() {
    return this.cardData?.featured ? 'brand' : 'neutral';
  }

  get hasImage() {
    return !!this.cardData?.imageUrl;
  }

  get title() {
    return this.cardData?.title || '';
  }

  get description() {
    return this.cardData?.description || this.cardData?.excerpt || '';
  }

  get price() {
    return this.cardData?.price || '';
  }

  get highlights() {
    return this.cardData?.highlights || [];
  }

  get category() {
    return this.cardData?.category || 'Featured Read';
  }

  get bookActionLabel() {
    return this.actionLabel || 'Read Details';
  }

  get planActionLabel() {
    return this.actionLabel || 'Subscribe';
  }

  handleAction() {
    this.dispatchEvent(
      new CustomEvent('cardaction', {
        detail: {
          cardType: this.cardType,
          cardData: this.cardData
        }
      })
    );
  }
}
