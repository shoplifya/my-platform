export interface UserRegisteredEvent {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface SubscriptionActivatedEvent {
  tenantId: string;
  plan: string;
  status: string;
  currentPeriodEnd: string;
}

export interface SubscriptionCancelledEvent {
  tenantId: string;
  cancelledAt: string;
  cancelAtPeriodEnd: boolean;
}
