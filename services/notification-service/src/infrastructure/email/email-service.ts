import nodemailer from 'nodemailer';
import { config } from '../../config';
import { logger } from '@saas-platform/shared';

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user
        ? {
            user: config.smtp.user,
            pass: config.smtp.password,
          }
        : undefined,
    });
  }

  async sendEmail(options: {
    to: string;
    subject: string;
    html: string;
    text?: string;
  }): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: config.smtp.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
      });

      logger.info('Email sent', { to: options.to, subject: options.subject });
    } catch (error) {
      logger.error('Failed to send email', {
        to: options.to,
        error: (error as Error).message,
      });
      throw error;
    }
  }

  async sendWelcomeEmail(email: string, name: string): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: 'Welcome to the Platform!',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Welcome, ${name}!</h1>
          <p>Thank you for joining our platform. Your store has been created and is ready to use.</p>
          <p>Here's what you can do next:</p>
          <ul>
            <li>Add products to your catalog</li>
            <li>Choose and customize a theme</li>
            <li>Set up your custom domain</li>
            <li>Configure payment methods</li>
            <li>Invite team members</li>
          </ul>
          <p style="margin-top: 20px;">
            <a href="#" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
              Get Started
            </a>
          </p>
        </div>
      `,
    });
  }

  async sendInvitationEmail(
    email: string,
    tenantName: string,
    role: string,
    inviteLink: string,
  ): Promise<void> {
    await this.sendEmail({
      to: email,
      subject: `You've been invited to join ${tenantName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">You've Been Invited!</h1>
          <p>You have been invited to join <strong>${tenantName}</strong> as a <strong>${role}</strong>.</p>
          <p style="margin-top: 20px;">
            <a href="${inviteLink}" style="background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
              Accept Invitation
            </a>
          </p>
          <p style="color: #666; font-size: 12px; margin-top: 30px;">
            This invitation will expire in 7 days.
          </p>
        </div>
      `,
    });
  }

  async sendSubscriptionEmail(
    email: string,
    planName: string,
    status: string,
  ): Promise<void> {
    const statusMessages: Record<string, string> = {
      activated: 'Your subscription has been activated.',
      cancelled: 'Your subscription has been cancelled.',
      expired: 'Your subscription has expired.',
      upgraded: 'Your subscription has been upgraded.',
    };

    await this.sendEmail({
      to: email,
      subject: `Subscription ${status}: ${planName}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h1 style="color: #333;">Subscription Update</h1>
          <p>${statusMessages[status] || `Subscription status: ${status}`}</p>
          <p>Plan: <strong>${planName}</strong></p>
        </div>
      `,
    });
  }
}
