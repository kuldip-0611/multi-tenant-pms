import dotenv from 'dotenv';

dotenv.config();

const required = (key: string): string => {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  mongodbUri: required('MONGODB_URI'),
  redisUrl: process.env.REDIS_URL ?? '',
  clientOrigin: required('CLIENT_ORIGIN'),
  accessTokenSecret: required('ACCESS_TOKEN_SECRET'),
  refreshTokenSecret: required('REFRESH_TOKEN_SECRET'),
  accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900),
  refreshTokenTtlSeconds: Number(process.env.REFRESH_TOKEN_TTL_SECONDS ?? 604800),
  verificationTokenTtlMinutes: Number(process.env.VERIFICATION_TOKEN_TTL_MINUTES ?? 30),
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  smtpHost: process.env.SMTP_HOST ?? '',
  smtpPort: Number(process.env.SMTP_PORT ?? 587),
  smtpUser: process.env.SMTP_USER ?? '',
  smtpPass: process.env.SMTP_PASS ?? '',
  smtpFrom: process.env.SMTP_FROM ?? 'noreply@localhost',
  reminderCron: process.env.REMINDER_CRON ?? '*/5 * * * *',
  dueSoonHours: Number(process.env.DUE_SOON_HOURS ?? 24),
  reminderCooldownHours: Number(process.env.REMINDER_COOLDOWN_HOURS ?? 24),
  isProduction: (process.env.NODE_ENV ?? 'development') === 'production',
};
