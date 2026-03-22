export const KAFKA_TOPICS = {
  // Auth events
  USER_REGISTERED: 'user.registered',
  USER_UPDATED: 'user.updated',
  USER_DELETED: 'user.deleted',
  USER_LOGIN: 'user.login',

  // Tenant events
  TENANT_CREATED: 'tenant.created',
  TENANT_UPDATED: 'tenant.updated',
  TENANT_SUSPENDED: 'tenant.suspended',
  TENANT_DELETED: 'tenant.deleted',
  TENANT_DOMAIN_CONFIGURED: 'tenant.domain.configured',

  // Subscription events
  SUBSCRIPTION_ACTIVATED: 'subscription.activated',
  SUBSCRIPTION_UPGRADED: 'subscription.upgraded',
  SUBSCRIPTION_CANCELLED: 'subscription.cancelled',
  SUBSCRIPTION_EXPIRED: 'subscription.expired',

  // Payment events
  PAYMENT_COMPLETED: 'payment.completed',
  PAYMENT_FAILED: 'payment.failed',
  PAYMENT_REFUNDED: 'payment.refunded',

  // Catalog events
  CATALOG_INITIALIZED: 'catalog.initialized',
  PRODUCT_CREATED: 'product.created',
  PRODUCT_UPDATED: 'product.updated',
  PRODUCT_DELETED: 'product.deleted',
  ORDER_CREATED: 'order.created',
  ORDER_PAYMENT_COMPLETED: 'order.payment.completed',

  // Theme events
  THEME_PURCHASED: 'theme.purchased',
  THEME_APPLIED: 'theme.applied',
  THEME_CUSTOMIZED: 'theme.customized',

  // Mobile events
  MOBILE_BUILD_REQUESTED: 'mobile.build.requested',
  MOBILE_BUILD_COMPLETED: 'mobile.build.completed',
  MOBILE_BUILD_FAILED: 'mobile.build.failed',

  // Notification events
  NOTIFICATION_SEND: 'notification.send',
  NOTIFICATION_EMAIL: 'notification.email',
  NOTIFICATION_SMS: 'notification.sms',
  NOTIFICATION_PUSH: 'notification.push',
} as const;

export type KafkaTopic = (typeof KAFKA_TOPICS)[keyof typeof KAFKA_TOPICS];
