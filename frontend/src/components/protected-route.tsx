'use client';

import { Spin } from 'antd';
import { useRouter } from 'next/navigation';
import { ReactNode, useEffect } from 'react';
import { UserRole } from '@/lib/types';
import { useAuth } from './auth-provider';

export const ProtectedRoute = ({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: UserRole[];
}) => {
  const { user, isBootstrapping } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isBootstrapping) {
      return;
    }

    if (!user) {
      router.replace('/login');
      return;
    }

    if (roles && !roles.includes(user.role)) {
      router.replace('/unauthorized');
    }
  }, [isBootstrapping, user, roles, router]);

  if (isBootstrapping || !user || (roles && !roles.includes(user.role))) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  return <>{children}</>;
};
