import { APPLICATION_SCOPE, publish, subscribe, unsubscribe } from 'lightning/messageService';
import BV_SUBSCRIPTION_CHANNEL from '@salesforce/messageChannel/BvSubscriptionMessageChannel__c';

export const BV_SUBSCRIPTION_EVENT_TYPES = Object.freeze({
  CHANGED: 'SUBSCRIPTION_CHANGED',
  PROFILE_AVATAR_CHANGED: 'PROFILE_AVATAR_CHANGED'
});

export function publishSubscriptionChanged(messageContext, payload = {}) {
  if (!messageContext) {
    return;
  }

  publish(messageContext, BV_SUBSCRIPTION_CHANNEL, {
    eventType: BV_SUBSCRIPTION_EVENT_TYPES.CHANGED,
    publishedAt: new Date().toISOString(),
    ...payload
  });
}

export function subscribeSubscriptionChanged(messageContext, listener) {
  if (!messageContext || typeof listener !== 'function') {
    return null;
  }

  return subscribe(messageContext, BV_SUBSCRIPTION_CHANNEL, listener, {
    scope: APPLICATION_SCOPE
  });
}

export function publishProfileAvatarChanged(messageContext, payload = {}) {
  if (!messageContext) {
    return;
  }

  publish(messageContext, BV_SUBSCRIPTION_CHANNEL, {
    eventType: BV_SUBSCRIPTION_EVENT_TYPES.PROFILE_AVATAR_CHANGED,
    publishedAt: new Date().toISOString(),
    ...payload
  });
}

export function unsubscribeFromChannel(subscriptionRef) {
  if (subscriptionRef) {
    unsubscribe(subscriptionRef);
  }
}
