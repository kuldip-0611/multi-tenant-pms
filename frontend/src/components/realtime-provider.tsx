'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ReactNode, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import { getAccessToken } from '@/lib/auth-storage';
import { useAuth } from './auth-provider';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

let socket: Socket | null = null;

export const RealtimeProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!user) {
      socket?.disconnect();
      socket = null;
      return;
    }

    const token = getAccessToken();
    if (!token) {
      return;
    }

    if (!socket) {
      socket = io(API_URL, {
        auth: { token },
        transports: ['websocket'],
      });
    } else {
      socket.auth = { token };
      if (!socket.connected) {
        socket.connect();
      }
    }

    const refreshWorkspace = () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['project'] });
      void queryClient.invalidateQueries({ queryKey: ['board'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['activity'] });
    };

    const events = [
      'task:created',
      'task:updated',
      'task:assigned',
      'task:statusChanged',
      'task:deleted',
      'project:created',
      'project:updated',
      'project:deleted',
      'notification:new',
    ];

    events.forEach((event) => socket?.on(event, refreshWorkspace));
    socket.on('connect', refreshWorkspace);

    return () => {
      events.forEach((event) => socket?.off(event, refreshWorkspace));
      socket?.off('connect', refreshWorkspace);
    };
  }, [user, queryClient]);

  return <>{children}</>;
};
