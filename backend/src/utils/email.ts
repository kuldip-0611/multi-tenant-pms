import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/env';

type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

type SendEmailResult = {
  previewUrl?: string;
};

let transporterPromise: Promise<Transporter> | null = null;

const createTransporter = async (): Promise<Transporter> => {
  if (env.smtpHost) {
    return nodemailer.createTransport({
      host: env.smtpHost,
      port: env.smtpPort,
      secure: env.smtpPort === 465,
      auth: env.smtpUser
        ? {
            user: env.smtpUser,
            pass: env.smtpPass,
          }
        : undefined,
    });
  }

  if (env.isProduction) {
    throw new Error('SMTP is required in production');
  }

  const testAccount = await nodemailer.createTestAccount();
  return nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
};

const getTransporter = async (): Promise<Transporter> => {
  if (!transporterPromise) {
    transporterPromise = createTransporter();
  }
  return transporterPromise;
};

export const sendEmail = async ({ to, subject, html, text }: SendEmailInput): Promise<SendEmailResult> => {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: env.smtpFrom,
    to,
    subject,
    html,
    text,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  return previewUrl ? { previewUrl } : {};
};

export const sendVerificationEmail = async (
  to: string,
  name: string,
  verificationUrl: string,
): Promise<SendEmailResult> =>
  sendEmail({
    to,
    subject: 'Verify your account',
    text: `Hi ${name}, verify your account using this link: ${verificationUrl}`,
    html: `
      <p>Hi ${name},</p>
      <p>Verify your account by clicking the link below. This link expires soon and can be used only once.</p>
      <p><a href="${verificationUrl}">Verify account</a></p>
    `,
  });
