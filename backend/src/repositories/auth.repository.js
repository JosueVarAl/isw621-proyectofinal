const User = require('../models/User');
const Session = require('../models/Session');

const authRepository = {
  findUserByEmail(email, includeSecrets = false) {
    const q = User.findOne({ email: email.toLowerCase().trim() });
    if (includeSecrets) {
      q.select('+passwordHash +emailVerificationTokenHash +emailVerificationExpiresAt +passwordResetTokenHash +passwordResetExpiresAt');
    }
    return q;
  },

  findUserById(id, includeSecrets = false) {
    const q = User.findById(id);
    if (includeSecrets) q.select('+passwordHash');
    return q;
  },

  findUserByGoogleId(googleId) {
    return User.findOne({ googleId });
  },

  findUserByVerificationHash(tokenHash) {
    return User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
    }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');
  },

  findUserByResetHash(tokenHash) {
    return User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    }).select('+passwordResetTokenHash +passwordResetExpiresAt +passwordHash');
  },

  createUser(data) {
    return User.create(data);
  },

  createSession(data) {
    return Session.create(data);
  },

  findActiveSessionByIdAndHash(sessionId, refreshTokenHash) {
    return Session.findOne({
      _id: sessionId,
      refreshTokenHash,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
  },

  revokeSessionById(sessionId) {
    return Session.findByIdAndUpdate(sessionId, { revokedAt: new Date() });
  },

  revokeAllUserSessions(userId) {
    return Session.updateMany(
      { user: userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  },
};

module.exports = authRepository;
