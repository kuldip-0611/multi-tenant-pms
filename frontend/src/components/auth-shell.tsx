'use client';

import { Card, Typography } from 'antd';
import Link from 'next/link';
import { ReactNode } from 'react';

export const AuthShell = ({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) => (
  <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
    <Card className="w-full max-w-md shadow-sm">
      <div className="mb-6">
        <Link href="/" className="text-sm font-semibold tracking-wide text-blue-700">
          Multi-Tenant PMS
        </Link>
        <Typography.Title level={3} className="!mb-1 !mt-3">
          {title}
        </Typography.Title>
        <Typography.Paragraph type="secondary" className="!mb-0">
          {subtitle}
        </Typography.Paragraph>
      </div>
      {children}
    </Card>
  </div>
);
