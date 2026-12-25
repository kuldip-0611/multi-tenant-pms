'use client';

import { Alert, Button, Form, Input } from 'antd';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { useAuth } from '@/components/auth-provider';
import { getApiErrorMessage } from '@/lib/api';

type LoginForm = {
  email: string;
  password: string;
};

export default function LoginPage() {
  const { login, user, isBootstrapping } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isBootstrapping && user) {
      router.replace('/dashboard');
    }
  }, [isBootstrapping, user, router]);

  const onFinish = async (values: LoginForm) => {
    setSubmitting(true);
    setError(null);
    try {
      await login(values.email, values.password);
      router.replace('/dashboard');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to log in'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Access your organization workspace.">
      {error ? <Alert className="mb-4" type="error" title={error} showIcon /> : null}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          label="Email"
          name="email"
          rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
        >
          <Input size="large" autoComplete="email" />
        </Form.Item>
        <Form.Item
          label="Password"
          name="password"
          rules={[{ required: true, message: 'Enter your password' }]}
        >
          <Input.Password size="large" autoComplete="current-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
          Sign in
        </Button>
      </Form>
      <div className="mt-4 flex justify-between text-sm">
        <Link href="/register">Create organization</Link>
        <Link href="/resend-verification">Resend verification</Link>
      </div>
    </AuthShell>
  );
}
