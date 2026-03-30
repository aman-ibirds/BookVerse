import { LightningElement, api } from 'lwc';

export default class BvCommonSectionHeader extends LightningElement {
  @api title;
  @api subtitle;
}