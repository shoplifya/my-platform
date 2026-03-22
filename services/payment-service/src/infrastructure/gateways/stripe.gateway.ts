import Stripe from 'stripe';
import { config } from '../../config';
import { logger } from '@saas-platform/shared';

export class StripeGateway {
  private stripe: Stripe;

  constructor() {
    this.stripe = new Stripe(config.stripe.secretKey, {
      apiVersion: '2023-10-16',
    });
  }

  async createCustomer(email: string, name: string, metadata?: Record<string, string>): Promise<string> {
    const customer = await this.stripe.customers.create({
      email,
      name,
      metadata,
    });

    logger.info('Stripe customer created', { customerId: customer.id });
    return customer.id;
  }

  async createSubscription(
    customerId: string,
    priceId: string,
    trialDays?: number,
  ): Promise<{
    subscriptionId: string;
    clientSecret: string | null;
    status: string;
  }> {
    const subscription = await this.stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
      ...(trialDays && { trial_period_days: trialDays }),
    });

    const latestInvoice = subscription.latest_invoice;
    let clientSecret: string | null = null;

    if (latestInvoice && typeof latestInvoice !== 'string') {
      const paymentIntent = latestInvoice.payment_intent;
      if (paymentIntent && typeof paymentIntent !== 'string') {
        clientSecret = paymentIntent.client_secret;
      }
    }

    logger.info('Stripe subscription created', {
      subscriptionId: subscription.id,
      status: subscription.status,
    });

    return {
      subscriptionId: subscription.id,
      clientSecret,
      status: subscription.status,
    };
  }

  async cancelSubscription(
    subscriptionId: string,
    cancelAtPeriodEnd: boolean,
  ): Promise<void> {
    if (cancelAtPeriodEnd) {
      await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true,
      });
    } else {
      await this.stripe.subscriptions.cancel(subscriptionId);
    }

    logger.info('Stripe subscription cancelled', { subscriptionId, cancelAtPeriodEnd });
  }

  async createPaymentIntent(
    amount: number,
    currency: string,
    customerId?: string,
    metadata?: Record<string, string>,
  ): Promise<{
    paymentIntentId: string;
    clientSecret: string;
  }> {
    const paymentIntent = await this.stripe.paymentIntents.create({
      amount: Math.round(amount * 100), // Convert to cents
      currency: currency.toLowerCase(),
      ...(customerId && { customer: customerId }),
      metadata,
    });

    return {
      paymentIntentId: paymentIntent.id,
      clientSecret: paymentIntent.client_secret!,
    };
  }

  async constructWebhookEvent(
    payload: string | Buffer,
    signature: string,
  ): Promise<Stripe.Event> {
    return this.stripe.webhooks.constructEvent(
      payload,
      signature,
      config.stripe.webhookSecret,
    );
  }

  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    return this.stripe.subscriptions.retrieve(subscriptionId);
  }

  async createPortalSession(
    customerId: string,
    returnUrl: string,
  ): Promise<string> {
    const session = await this.stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
    });

    return session.url;
  }
}
