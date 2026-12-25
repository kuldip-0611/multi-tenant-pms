import { Types } from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../../config/env';
import { redisIncrWithTtl } from '../../config/redis';
import { Organization } from '../../models/Organization';
import { Session } from '../../models/Session';
import { User, UserDocument } from '../../models/User';
import { AppError } from '../../utils/errors';
import { generateSecureToken, hashToken, slugify } from '../../utils/crypto';
import { sendVerificationEmail } from '../../utils/email';
import { hashPassword, verifyPassword } from '../../utils/password';
import {
  createAccessToken,
  createRefreshToken,
  getRefreshTokenExpiryDate,
} from '../../utils/tokens';
import {
  LoginInput,
  RegisterOrganizationInput,
  ResendVerificationInput,
  VerifyEmailInput,
} from './auth.validation';
import {
  cacheSession,
  clearUserSessionsCache,
  deleteCachedSession,
  denyAccessToken,
  rememberUserSession,
} from './sessionCache';

type RequestMeta = {
  userAgent?: string;
  ipAddress?: string;
};

type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
};

const publicUser = (user: UserDocument) => ({
  id: String(user._id),
  organizationId: String(user.organizationId),
  name: user.name,
  email: user.email,
  role: user.role,
  status: user.status,
  isVerified: user.isVerified,
});

const issueVerification = async (user: UserDocument): Promise<{ previewUrl?: string }> => {
  const rawToken = generateSecureToken();
  user.verificationTokenHash = hashToken(rawToken);
  user.verificationExpiresAt = new Date(Date.now() + env.verificationTokenTtlMinutes * 60 * 1000);
  user.isVerified = false;
  await user.save();

  const verificationUrl = `${env.clientOrigin}/verify-email?token=${rawToken}`;
  return sendVerificationEmail(user.email, user.name, verificationUrl);
};

const createSessionTokens = async (user: UserDocument, meta: RequestMeta): Promise<AuthTokens> => {
  const refreshToken = createRefreshToken();
  const session = await Session.create({
    userId: user._id,
    organizationId: user.organizationId,
    familyId: uuidv4(),
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: getRefreshTokenExpiryDate(),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  const { token: accessToken } = createAccessToken({
    sub: String(user._id),
    organizationId: String(user.organizationId),
    role: user.role,
    sessionId: String(session._id),
  });

  await cacheSession({
    sessionId: String(session._id),
    userId: String(user._id),
    organizationId: String(user.organizationId),
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
  });
  await rememberUserSession(String(user._id), String(session._id));

  return {
    accessToken,
    refreshToken,
    sessionId: String(session._id),
  };
};

export const registerOrganization = async (input: RegisterOrganizationInput) => {
  const existingUser = await User.findOne({ email: input.email });
  if (existingUser) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const baseSlug = slugify(input.organizationName) || 'organization';
  let slug = baseSlug;
  let suffix = 1;
  while (await Organization.exists({ slug })) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const organization = await Organization.create({
    name: input.organizationName,
    slug,
  });

  const user = await User.create({
    organizationId: organization._id,
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'admin',
    status: 'active',
    isVerified: false,
  });

  const emailResult = await issueVerification(user);

  return {
    message: 'Organization registered. Check your email to verify the admin account.',
    previewUrl: env.isProduction ? undefined : emailResult.previewUrl,
  };
};

export const verifyEmail = async (input: VerifyEmailInput) => {
  const tokenHash = hashToken(input.token);
  const user = await User.findOneAndUpdate(
    {
      verificationTokenHash: tokenHash,
      verificationExpiresAt: { $gt: new Date() },
      isVerified: false,
    },
    {
      $set: { isVerified: true },
      $unset: { verificationTokenHash: 1, verificationExpiresAt: 1 },
    },
    { returnDocument: 'after' },
  );

  if (!user) {
    throw new AppError(400, 'VERIFICATION_TOKEN_INVALID', 'Verification link is invalid or expired');
  }

  return { message: 'Email verified successfully. You can now log in.' };
};

export const resendVerification = async (input: ResendVerificationInput) => {
  const cooldownKey = `verify:cooldown:${input.email}`;
  const attempts = await redisIncrWithTtl(cooldownKey, 60);
  if (attempts && attempts > 1) {
    throw new AppError(429, 'RATE_LIMITED', 'Please wait before requesting another verification email');
  }

  const user = await User.findOne({ email: input.email });
  if (!user || user.isVerified) {
    return {
      message: 'If an unverified account exists, a verification email has been sent.',
    };
  }

  const emailResult = await issueVerification(user);
  return {
    message: 'If an unverified account exists, a verification email has been sent.',
    previewUrl: env.isProduction ? undefined : emailResult.previewUrl,
  };
};

export const login = async (input: LoginInput, meta: RequestMeta) => {
  const user = await User.findOne({ email: input.email });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.isVerified) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email before logging in');
  }

  if (user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account is deactivated');
  }

  const tokens = await createSessionTokens(user, meta);
  const organization = await Organization.findById(user.organizationId);

  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    user: publicUser(user),
    organization: organization
      ? { id: String(organization._id), name: organization.name, slug: organization.slug }
      : null,
  };
};

export const refreshSession = async (refreshToken: string | undefined, meta: RequestMeta) => {
  if (!refreshToken) {
    throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token is missing');
  }

  const currentSession = await Session.findOne({ refreshTokenHash: hashToken(refreshToken) });
  if (!currentSession) {
    throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token is invalid');
  }

  const rejectReusedRefreshToken = async (): Promise<never> => {
    const revokedRecently =
      Boolean(currentSession.revokedAt) &&
      Date.now() - currentSession.revokedAt!.getTime() < 10_000 &&
      Boolean(currentSession.replacedBySessionId);

    if (revokedRecently) {
      throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token is invalid');
    }

    await Session.updateMany(
      { familyId: currentSession.familyId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date() } },
    );
    await deleteCachedSession(String(currentSession._id));
    throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token reuse detected');
  };

  if (currentSession.revokedAt) {
    await rejectReusedRefreshToken();
  }

  if (currentSession.expiresAt.getTime() <= Date.now()) {
    currentSession.revokedAt = new Date();
    await currentSession.save();
    throw new AppError(401, 'REFRESH_TOKEN_INVALID', 'Refresh token expired');
  }

  const user = await User.findById(currentSession.userId);
  if (!user || user.status !== 'active' || !user.isVerified) {
    currentSession.revokedAt = new Date();
    await currentSession.save();
    throw new AppError(401, 'SESSION_REVOKED', 'Session is no longer valid');
  }

  const nextRefreshToken = createRefreshToken();
  const nextSession = await Session.create({
    userId: user._id,
    organizationId: user.organizationId,
    familyId: currentSession.familyId,
    refreshTokenHash: hashToken(nextRefreshToken),
    expiresAt: getRefreshTokenExpiryDate(),
    userAgent: meta.userAgent,
    ipAddress: meta.ipAddress,
  });

  const rotated = await Session.findOneAndUpdate(
    { _id: currentSession._id, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date(), replacedBySessionId: nextSession._id } },
    { returnDocument: 'after' },
  );

  if (!rotated) {
    nextSession.revokedAt = new Date();
    await nextSession.save();
    const latestSession = await Session.findById(currentSession._id);
    if (latestSession) {
      currentSession.revokedAt = latestSession.revokedAt;
      currentSession.replacedBySessionId = latestSession.replacedBySessionId;
    }
    await rejectReusedRefreshToken();
  }

  await deleteCachedSession(String(currentSession._id));

  const { token: accessToken } = createAccessToken({
    sub: String(user._id),
    organizationId: String(user.organizationId),
    role: user.role,
    sessionId: String(nextSession._id),
  });

  await cacheSession({
    sessionId: String(nextSession._id),
    userId: String(user._id),
    organizationId: String(user.organizationId),
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    isVerified: user.isVerified,
  });
  await rememberUserSession(String(user._id), String(nextSession._id));

  const organization = await Organization.findById(user.organizationId);

  return {
    accessToken,
    refreshToken: nextRefreshToken,
    user: publicUser(user),
    organization: organization
      ? { id: String(organization._id), name: organization.name, slug: organization.slug }
      : null,
  };
};

export const logout = async (refreshToken: string | undefined, accessTokenId?: string) => {
  if (accessTokenId) {
    await denyAccessToken(accessTokenId);
  }

  if (!refreshToken) {
    return;
  }

  const session = await Session.findOne({ refreshTokenHash: hashToken(refreshToken) });
  if (!session) {
    return;
  }

  session.revokedAt = new Date();
  await session.save();
  await deleteCachedSession(String(session._id));
};

export const getCurrentUser = async (userId: string, organizationId: string) => {
  const user = await User.findOne({
    _id: userId,
    organizationId: new Types.ObjectId(organizationId),
  });

  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const organization = await Organization.findById(user.organizationId);

  return {
    user: publicUser(user),
    organization: organization
      ? { id: String(organization._id), name: organization.name, slug: organization.slug }
      : null,
  };
};

export const revokeUserSessions = async (userId: string): Promise<void> => {
  await Session.updateMany(
    { userId, revokedAt: { $exists: false } },
    { $set: { revokedAt: new Date() } },
  );
  await clearUserSessionsCache(userId);
};
