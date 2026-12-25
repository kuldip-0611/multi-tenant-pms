'use client';

import { Alert, Button, Spin } from 'antd';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { getApiErrorMessage } from '@/lib/api';
import { verifyEmail } from '@/lib/auth-api';

const VerifyEmailContent = () => {
  const searchParams = useSearchParams();
  const token = searchParams.get('token');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email...');
  const hasRequested = useRef(false);

  useEffect(() => {
    if (hasRequested.current) {
      return;
    }
    hasRequested.current = true;

    const run = async () => {
      if (!token) {
        setStatus('error');
        setMessage('Verification token is missing.');
        return;
      }

      try {
        const result = await verifyEmail(token);
        setStatus('success');
        setMessage(result.message);
      } catch (error) {
        setStatus('error');
        setMessage(getApiErrorMessage(error, 'Verification failed'));
      }
    };

    void run();
  }, [token]);

  return (
    <AuthShell title="Email verification" subtitle="Confirm your account to continue.">
      {status === 'loading' ? (
        <div className="flex justify-center py-8">
          <Spin />
        </div>
      ) : (
        <Alert type={status === 'success' ? 'success' : 'error'} title={message} showIcon />
      )}
      <div className="mt-4 flex gap-3">
        <Link href="/login">
          <Button type="primary">Go to login</Button>
        </Link>
        <Link href="/resend-verification">
          <Button>Resend email</Button>
        </Link>
      </div>
    </AuthShell>
  );
};

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center">
          <Spin size="large" />
        </div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
