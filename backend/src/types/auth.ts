export const USER_ROLES = ['admin', 'manager', 'employee'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'inactive'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export type AuthUser = {
  id: string;
  organizationId: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
  sessionId: string;
  tokenId: string;
};

export type AccessTokenPayload = {
  sub: string;
  organizationId: string;
  role: UserRole;
  sessionId: string;
  jti: string;
};
