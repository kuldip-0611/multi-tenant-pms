'use client';

import { Button, Result } from 'antd';
import Link from 'next/link';

export default function UnauthorizedPage() {
  return (
    <Result
      status="403"
      title="403"
      subTitle="You do not have permission to access this page."
      extra={
        <Link href="/dashboard">
          <Button type="primary">Back to dashboard</Button>
        </Link>
      }
    />
  );
}
