const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const compression = require('compression');

const dataStore = require('./data-store');
const addressRoutes = require('./routes/address');

function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(compression());
  app.use(cors());
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  // This server is meant to be called by many WooCommerce sites; a per-IP
  // limit protects it from any single misbehaving client without requiring
  // customers to register for their own key.
  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: Number(process.env.RATE_LIMIT_PER_MINUTE || 120),
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api/', limiter);

  app.get('/health', (req, res) => {
    const loadedAt = dataStore.getLoadedAt();
    res.json({
      status: 'ok',
      dataLoadedAt: loadedAt ? loadedAt.toISOString() : null,
    });
  });

  app.use('/api/v1', addressRoutes);

  app.use((req, res) => {
    res.status(404).json({ success: false, message: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  return app;
}

module.exports = createApp;
