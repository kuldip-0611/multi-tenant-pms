'use client';

import { Alert, Button, Form, Input } from 'antd';
import Link from 'next/link';
import { useState } from 'react';
import { AuthShell } from '@/components/auth-shell';
import { getApiErrorMessage } from '@/lib/api';
import { resendVerification } from '@/lib/auth-api';

export default function ResendVerificationPage() {
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onFinish = async (values: { email: string }) => {
    setSubmitting(true);
    setError(null);
    try {
      const result = await resendVerification(values.email);
      setSuccess(result.message);
      setPreviewUrl(result.previewUrl ?? null);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to resend verification email'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Resend verification" subtitle="We'll send a new one-time verification link.">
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
            ) : null
          }
        />
      ) : null}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          label="Email"
          name="email"
          rules={[{ required: true, type: 'email', message: 'Enter a valid email' }]}
        >
          <Input size="large" />
        </Form.Item>
        <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
          Send verification email
        </Button>
      </Form>
      <div className="mt-4 text-sm">
        Back to <Link href="/login">Sign in</Link>
      </div>
    </AuthShell>
  );
}
