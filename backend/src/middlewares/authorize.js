const AppError = require('../utils/AppError');

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Forbidden: requires role [${allowedRoles.join(', ')}]`,
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

module.exports = { authorize };
