import { LightningElement, api } from 'lwc';

export default class BvCommonTileGrid extends LightningElement {
  @api items = [];
  @api columns = 3;
  @api variant = 'course';

  get gridClass() {
    return 'bv-grid columns-' + this.columns;
  }

  get normalizedItems() {
    return (this.items || []).map((item, idx) => {
      const isIcon = this.variant === 'icon';
      const isRole = this.variant === 'role';
      const cardClass = 'bv-card ' + this.variant;
      return {
        id: item.id || 'item-' + idx,
        title: item.title,
        description: item.description,
        badge: isIcon ? item.badge : null,
        avatar: isRole,
        badgeClass: 'badge',
        avatarClass: 'avatar',
        cardClass
      };
    });
  }
}