'use client';

import { AntdRegistry } from '@ant-design/nextjs-registry';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App, ConfigProvider } from 'antd';
import { ReactNode, useState } from 'react';
import { AuthProvider } from './auth-provider';
import { RealtimeProvider } from './realtime-provider';

export const Providers = ({ children }: { children: ReactNode }) => {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <AntdRegistry>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: '#1d4ed8',
            borderRadius: 8,
          },
        }}
      >
        <App>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <RealtimeProvider>{children}</RealtimeProvider>
            </AuthProvider>
          </QueryClientProvider>
        </App>
      </ConfigProvider>
    </AntdRegistry>
  );
};
