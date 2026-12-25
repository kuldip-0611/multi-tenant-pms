export type UserRole = 'admin' | 'manager' | 'employee';
export type UserStatus = 'active' | 'inactive';

export type AuthUser = {
  id: string;
  organizationId: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  isVerified: boolean;
};

export type Organization = {
  id: string;
  name: string;
  slug: string;
};

export type ApiSuccess<T> = {
  success: true;
  data: T;
};

export type ApiError = {
  success: false;
  code: string;
  message: string;
  details?: unknown;
};

export type SessionPayload = {
  accessToken: string;
  user: AuthUser;
  organization: Organization | null;
};
