const { initConfig } = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { createApp } = require('./app');

async function start() {
  const cfg = await initConfig();
  await connectDB(cfg.mongodbUri);

  const app = createApp();
  const server = app.listen(cfg.port, '127.0.0.1', () => {
    console.log(
      JSON.stringify({
        msg: 'EventHub API server started',
        port: cfg.port,
        env: cfg.nodeEnv,
      })
    );
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
