import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { getAccessToken, setAccessToken } from './auth-storage';
import { ApiError, SessionPayload } from './types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

type RetriableRequest = InternalAxiosRequestConfig & { _retry?: boolean };

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise: Promise<SessionPayload | null> | null = null;

const requestRefresh = async (): Promise<SessionPayload> => {
  const response = await api.post<{ success: true; data: SessionPayload }>('/auth/refresh');
  setAccessToken(response.data.data.accessToken);
  return response.data.data;
};

export const refreshSession = async (): Promise<SessionPayload | null> => {
  if (!refreshPromise) {
    refreshPromise = requestRefresh()
      .catch(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 200);
        });
        return requestRefresh();
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
};

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as RetriableRequest | undefined;
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const url = originalRequest?.url ?? '';

    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/register-organization') ||
      url.includes('/auth/verify-email') ||
      url.includes('/auth/resend-verification');

    if (
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint ||
      status !== 401 ||
      code !== 'ACCESS_TOKEN_EXPIRED'
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;
    const session = await refreshSession();

    if (!session) {
      return Promise.reject(error);
    }

    originalRequest.headers.Authorization = `Bearer ${session.accessToken}`;
    return api(originalRequest);
  },
);

export const getApiErrorMessage = (error: unknown, fallback = 'Something went wrong'): string => {
  if (axios.isAxiosError<ApiError>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
};

export const restoreSession = async (): Promise<SessionPayload | null> => refreshSession();
