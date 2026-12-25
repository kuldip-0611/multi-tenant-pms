'use client';

import { Alert, Button, Form, Input } from 'antd';
import Link from 'next/link';
import { useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { getApiErrorMessage } from '@/lib/api';
import { registerOrganization } from '@/lib/auth-api';

type RegisterForm = {
  organizationName: string;
  name: string;
  email: string;
  password: string;
};

export default function RegisterPage() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: RegisterForm) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await registerOrganization(values);
      setSuccess(result.message);
      setPreviewUrl(result.previewUrl ?? null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to register organization'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Register organization"
      subtitle="Create a tenant and its first administrator."
    >
      {error ? <Alert className="mb-4" type="error" title={error} showIcon /> : null}
      {success ? (
        <Alert
          className="mb-4"
          type="success"
          showIcon
          title={success}
          description={
            previewUrl ? (
              <a href={previewUrl} target="_blank" rel="noreferrer">
                Open verification email
              </a>
            ) : (
              'Check your inbox for the verification link.'
            )
          }
        />
      ) : null}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          label="Organization name"
          name="organizationName"
          rules={[{ required: true, min: 2, message: 'Enter organization name' }]}
        >
          <Input size="large" />
        </Form.Item>
        <Form.Item
          label="Admin name"
          name="name"
          rules={[{ required: true, min: 2, message: 'Enter admin name' }]}
        >
          <Input size="large" />
        </Form.Item>
        <Form.Item
          label="Admin email"
          name="email"
          rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
        >
          <Input size="large" autoComplete="email" />
        </Form.Item>
        <Form.Item
          label="Password"
          name="password"
          rules={[
            { required: true, message: 'Enter a password' },
            { min: 8, message: 'Minimum 8 characters' },
          ]}
        >
          <Input.Password size="large" autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
          Create organization
        </Button>
      </Form>
      <div className="mt-4 text-sm">
        Already registered? <Link href="/login">Sign in</Link>
      </div>
    </AuthShell>
  );
}
