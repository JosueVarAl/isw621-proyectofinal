const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const AppError = require('../utils/AppError');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  generateRandomToken,
  hashToken,
} = require('../utils/tokens');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/email');
const { getConfig } = require('../config/env');
const authRepository = require('../repositories/auth.repository');

const BCRYPT_ROUNDS = 12;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 30 * 60 * 1000;

async function issueSessionTokens(user, meta = {}) {
  const placeholderHash = hashToken(generateRandomToken(16));
  const session = await authRepository.createSession({
    user: user._id,
    refreshTokenHash: placeholderHash,
    userAgent: meta.userAgent || '',
    ipAddress: meta.ipAddress || '',
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user, session._id);
  session.refreshTokenHash = hashToken(refreshToken);
  await session.save();

  return {
    accessToken,
    refreshToken,
    user: user.toSafeJSON(),
  };
}

function getGoogleOAuthClient() {
  const { google, urls } = getConfig();
  if (!google.clientId || !google.clientSecret) {
    throw new AppError('Google OAuth 2.0 is not configured on the server', 503, 'OAUTH_NOT_CONFIGURED');
  }
  return new OAuth2Client(
    google.clientId,
    google.clientSecret,
    `${urls.backend}/api/auth/google/callback`
  );
}

const authService = {
  async register({ name, email, password, role }, meta) {
    const existing = await authRepository.findUserByEmail(email);
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    // Prevent self-registration as administrator
    const safeRole = role === 'organizer' ? 'organizer' : 'attendee';
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const rawVerifyToken = generateRandomToken(32);

    const user = await authRepository.createUser({
      name,
      email,
      passwordHash,
      role: safeRole,
      emailVerified: false,
      emailVerificationTokenHash: hashToken(rawVerifyToken),
      emailVerificationExpiresAt: new Date(Date.now() + VERIFY_TTL_MS),
    });

    try {
      await sendVerificationEmail({ to: user.email, name: user.name, token: rawVerifyToken });
    } catch (emailErr) {
      console.error('Failed to send verification email:', emailErr.message);
    }

    const tokens = await issueSessionTokens(user, meta);
    return {
      ...tokens,
      ...(process.env.NODE_ENV === 'test' ? { verificationToken: rawVerifyToken } : {}),
    };
  },

  async verifyEmail(rawToken) {
    if (!rawToken) {
      throw new AppError('Verification token is required', 400, 'INVALID_TOKEN');
    }
    const user = await authRepository.findUserByVerificationHash(hashToken(rawToken));
    if (!user) {
      throw new AppError('Verification token is invalid or has expired', 400, 'INVALID_OR_EXPIRED_TOKEN');
    }

    user.emailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpiresAt = null;
    await user.save();

    return { emailVerified: true, user: user.toSafeJSON() };
  },

  async login({ email, password }, meta) {
    const user = await authRepository.findUserByEmail(email, true);
    if (!user || !user.passwordHash) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }
    if (!user.isActive) {
      throw new AppError('This account has been deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    return issueSessionTokens(user, meta);
  },

  async refresh(rawRefreshToken, meta) {
    if (!rawRefreshToken) {
      throw new AppError('Refresh token is required', 401, 'MISSING_REFRESH_TOKEN');
    }

    let payload;
    try {
      payload = verifyRefreshToken(rawRefreshToken);
    } catch {
      throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH_TOKEN');
    }

    const session = await authRepository.findActiveSessionByIdAndHash(
      payload.sid,
      hashToken(rawRefreshToken)
    );
    if (!session) {
      throw new AppError('Session has been revoked or expired', 401, 'SESSION_REVOKED');
    }

    const user = await authRepository.findUserById(payload.sub);
    if (!user || !user.isActive) {
      throw new AppError('Account is inactive or no longer exists', 401, 'UNAUTHORIZED');
    }

    // Rotate session token
    await authRepository.revokeSessionById(session._id);
    return issueSessionTokens(user, meta);
  },

  async logout(rawRefreshToken) {
    if (!rawRefreshToken) return { loggedOut: true };
    try {
      const payload = verifyRefreshToken(rawRefreshToken);
      if (payload.sid) {
        await authRepository.revokeSessionById(payload.sid);
      }
    } catch {
      // Ignore already expired/invalid refresh tokens on logout
    }
    return { loggedOut: true };
  },

  async logoutAll(userId) {
    await authRepository.revokeAllUserSessions(userId);
    return { loggedOutAll: true };
  },

  async getProfile(userId) {
    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    return user.toSafeJSON();
  },

  async forgotPassword(email) {
    const user = await authRepository.findUserByEmail(email, true);
    // Always return generic message to avoid user enumeration
    const response = {
      message: 'If an account with that email exists, a password reset link has been sent.',
    };

    if (!user || !user.isActive) {
      return response;
    }

    const rawResetToken = generateRandomToken(32);
    user.passwordResetTokenHash = hashToken(rawResetToken);
    user.passwordResetExpiresAt = new Date(Date.now() + RESET_TTL_MS);
    await user.save();

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token: rawResetToken,
    });

    if (process.env.NODE_ENV === 'test') {
      response.resetToken = rawResetToken;
    }
    return response;
  },

  async resetPassword({ token, newPassword }) {
    const user = await authRepository.findUserByResetHash(hashToken(token));
    if (!user) {
      throw new AppError('Password reset token is invalid or has expired', 400, 'INVALID_RESET_TOKEN');
    }

    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.passwordResetTokenHash = null;
    user.passwordResetExpiresAt = null;
    await user.save();

    // Invalidate all existing refresh sessions after password change
    await authRepository.revokeAllUserSessions(user._id);

    return { message: 'Password has been reset successfully. Please sign in again.' };
  },

  getGoogleAuthUrl() {
    const client = getGoogleOAuthClient();
    return client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'select_account',
      scope: ['openid', 'email', 'profile'],
    });
  },

  async handleGoogleCallback(code, meta) {
    if (!code) {
      throw new AppError('Missing Google authorization code', 400, 'MISSING_OAUTH_CODE');
    }
    const client = getGoogleOAuthClient();
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: getConfig().google.clientId,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      throw new AppError('Failed to verify Google identity payload', 401, 'OAUTH_INVALID');
    }

    let user = await authRepository.findUserByGoogleId(payload.sub);
    if (!user) {
      user = await authRepository.findUserByEmail(payload.email);
      if (user) {
        user.googleId = payload.sub;
        user.emailVerified = true;
        if (!user.avatarUrl && payload.picture) user.avatarUrl = payload.picture;
        await user.save();
      } else {
        user = await authRepository.createUser({
          name: payload.name || payload.email.split('@')[0],
          email: payload.email,
          googleId: payload.sub,
          avatarUrl: payload.picture || null,
          role: 'attendee',
          emailVerified: true,
        });
      }
    }

    if (!user.isActive) {
      throw new AppError('This account has been deactivated', 403, 'ACCOUNT_DEACTIVATED');
    }

    return issueSessionTokens(user, meta);
  },
};

module.exports = authService;
