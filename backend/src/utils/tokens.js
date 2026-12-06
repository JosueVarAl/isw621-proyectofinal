const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { getConfig } = require('../config/env');

function signAccessToken(user) {
  const { jwt: jwtCfg } = getConfig();
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
    },
    jwtCfg.accessSecret,
    { expiresIn: jwtCfg.accessExpiresIn }
  );
}

function signRefreshToken(user, sessionId) {
  const { jwt: jwtCfg } = getConfig();
  return jwt.sign(
    {
      sub: String(user._id),
      sid: String(sessionId),
      type: 'refresh',
    },
    jwtCfg.refreshSecret,
    { expiresIn: jwtCfg.refreshExpiresIn }
  );
}

function verifyAccessToken(token) {
  const { jwt: jwtCfg } = getConfig();
  return jwt.verify(token, jwtCfg.accessSecret);
}

function verifyRefreshToken(token) {
  const { jwt: jwtCfg } = getConfig();
  return jwt.verify(token, jwtCfg.refreshSecret);
}

function generateRandomToken(bytes = 32) {
  return crypto.randomBytes(bytes).toString('hex');
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  generateRandomToken,
  hashToken,
};
