const AppError = require('../utils/AppError');
const { verifyAccessToken } = require('../utils/tokens');
const User = require('../models/User');

async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.sub).select('_id name email role isActive emailVerified');
    if (!user || !user.isActive) {
      return next(new AppError('Account is inactive or no longer exists', 401, 'UNAUTHORIZED'));
    }

    req.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
    };
    return next();
  } catch (err) {
    return next(new AppError('Invalid or expired access token', 401, 'INVALID_TOKEN'));
  }
}

module.exports = { authenticate };
