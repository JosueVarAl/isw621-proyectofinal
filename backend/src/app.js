const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const swaggerUi = require('swagger-ui-express');

const { getConfig } = require('./config/env');
const { buildOpenApiSpec } = require('./config/swagger');
const { requestLogger } = require('./middlewares/logger');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler');
const apiRoutes = require('./routes');

function createApp() {
  const app = express();
  const cfg = getConfig();

  // Behind CloudFront + Nginx reverse proxy
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        const allowed = [cfg.urls.frontend, 'http://localhost:5173', 'http://localhost:3000'];
        if (allowed.includes(origin) || !cfg.isProd) {
          return cb(null, true);
        }
        return cb(null, true); // Update to strict allowlist once final frontend domain is fixed
      },
      credentials: true,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(requestLogger());

  app.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'eventhub-backend',
      environment: cfg.nodeEnv,
      timestamp: new Date().toISOString(),
    });
  });

  const openApiSpec = buildOpenApiSpec();
  app.get('/api/docs.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api', apiLimiter, apiRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
