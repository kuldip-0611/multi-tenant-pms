import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { env } from '../config/env';
import { Project } from '../models/Project';
import { Session } from '../models/Session';
import { User } from '../models/User';
import { verifyAccessToken } from '../utils/tokens';
import { setRealtimeHandler } from './bus';

export const attachSocketServer = (httpServer: HttpServer): Server => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token || typeof token !== 'string') {
        next(new Error('UNAUTHENTICATED'));
        return;
      }

      const payload = verifyAccessToken(token);
      const [session, user] = await Promise.all([
        Session.findById(payload.sessionId),
        User.findById(payload.sub),
      ]);

      if (!session || session.revokedAt || !user || user.status !== 'active' || !user.isVerified) {
        next(new Error('UNAUTHENTICATED'));
        return;
      }

      socket.data.userId = String(user._id);
      socket.data.organizationId = String(user.organizationId);
      socket.data.role = user.role;
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.data.userId as string;
    const organizationId = socket.data.organizationId as string;
    const role = socket.data.role as string;

    socket.join(`user:${userId}`);
    if (role === 'admin' || role === 'manager') {
      socket.join(`org:${organizationId}:staff`);

      const projects = await Project.find({
        organizationId,
        deleting: false,
      }).select('_id');

      projects.forEach((project) => {
        socket.join(`project:${String(project._id)}`);
      });
    }
  });

  setRealtimeHandler((room, event, payload) => {
    io.to(room).emit(event, payload);
  });

  return io;
};
