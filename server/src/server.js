import http from 'http';
import mongoose from 'mongoose';
import { loadEnv } from './config/env.js';
import { createApp } from './app.js';
import { createSocketServer } from './realtime/socket.js';

let config;
try {
  config = loadEnv();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = createApp({ clientOrigin: config.CLIENT_ORIGIN });
const server = http.createServer(app);
createSocketServer(server, { clientOrigin: config.CLIENT_ORIGIN });

async function start() {
  try {
    await mongoose.connect(config.MONGODB_URI);
  } catch (err) {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  }

  server.listen(config.PORT, () => {
    console.log(`Server listening on port ${config.PORT}`);
  });
}

async function shutdown() {
  console.log('Shutting down...');
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start();
