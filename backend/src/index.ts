import { createServer } from 'http';
import { createApp } from './app';
import { connectDatabase } from './config/db';
import { connectRedis } from './config/redis';
import { env } from './config/env';
import { startReminderScheduler } from './jobs/reminders';
import { attachSocketServer } from './realtime/socket';

const start = async (): Promise<void> => {
  await connectDatabase();
  await connectRedis();

  const app = createApp();
  const httpServer = createServer(app);
  attachSocketServer(httpServer);
  startReminderScheduler();

  httpServer.listen(env.port, () => {
    process.stdout.write(`API listening on port ${env.port}\n`);
  });
};

start().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Failed to start server';
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
