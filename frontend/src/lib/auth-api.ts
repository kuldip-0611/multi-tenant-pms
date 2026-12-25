import { api } from './api';
import { setAccessToken } from './auth-storage';
import { AuthUser, Organization, SessionPayload, UserRole, UserStatus } from './types';

export const registerOrganization = async (payload: {
  organizationName: string;
  name: string;
  email: string;
  password: string;
}) => {
  const response = await api.post<{
    success: true;
    data: { message: string; previewUrl?: string };
  }>('/auth/register-organization', payload);
  return response.data.data;
};

export const verifyEmail = async (token: string) => {
  const response = await api.post<{ success: true; data: { message: string } }>('/auth/verify-email', {
    token,
  });
  return response.data.data;
};

export const resendVerification = async (email: string) => {
  const response = await api.post<{
    success: true;
    data: { message: string; previewUrl?: string };
  }>('/auth/resend-verification', { email });
  return response.data.data;
};

export const login = async (payload: { email: string; password: string }) => {
  const response = await api.post<{ success: true; data: SessionPayload }>('/auth/login', payload);
  setAccessToken(response.data.data.accessToken);
  return response.data.data;
};

export const logout = async () => {
  await api.post('/auth/logout');
  setAccessToken(null);
};

export const fetchMe = async () => {
  const response = await api.get<{
    success: true;
    data: { user: AuthUser; organization: Organization | null };
  }>('/auth/me');
  return response.data.data;
};

export type ManagedUser = AuthUser & { createdAt: string };

export const fetchUsers = async () => {
  const response = await api.get<{ success: true; data: ManagedUser[] }>('/users');
  return response.data.data;
};

export const createUser = async (payload: {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}) => {
  const response = await api.post<{
    success: true;
    data: { user: ManagedUser; previewUrl?: string };
  }>('/users', payload);
  return response.data.data;
};

export const updateUserRole = async (userId: string, role: UserRole) => {
  const response = await api.patch<{ success: true; data: ManagedUser }>(`/users/${userId}/role`, {
    role,
  });
  return response.data.data;
};

export const updateUserStatus = async (userId: string, status: UserStatus) => {
  const response = await api.patch<{ success: true; data: ManagedUser }>(`/users/${userId}/status`, {
    status,
  });
  return response.data.data;
};
