const morgan = require('morgan');
const { getConfig } = require('../config/env');

function requestLogger() {
  const { nodeEnv } = getConfig();
  if (nodeEnv === 'test') {
    return (_req, _res, next) => next();
  }
  return morgan(
    ':method :url :status :res[content-length] - :response-time ms'
  );
}

module.exports = { requestLogger };
