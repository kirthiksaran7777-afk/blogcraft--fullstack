const { AppError } = require("../utils/AppError");
const { verifyAuthToken, findUserById } = require("../services/auth.service");

function extractToken(req, env) {
  const cookieToken = req.cookies && req.cookies[env.COOKIE_NAME];
  if (cookieToken) return cookieToken;
  return null;
}

function createAuthMiddleware(env) {
  function resolveUser(req) {
    const token = extractToken(req, env);
    if (!token) return null;

    const payload = verifyAuthToken(token, env);
    if (!payload || !payload.sub) return null;

    return findUserById(payload.sub);
  }

  function requireAuth(req, _res, next) {
    try {
      const user = resolveUser(req);
      if (!user) {
        return next(
          new AppError(401, "UNAUTHORIZED", "Authentication required")
        );
      }
      req.user = user;
      return next();
    } catch {
      return next(
        new AppError(401, "UNAUTHORIZED", "Invalid or expired session")
      );
    }
  }

  function optionalAuth(req, _res, next) {
    try {
      req.user = resolveUser(req);
    } catch {
      req.user = null;
    }
    return next();
  }

  return { requireAuth, optionalAuth };
}

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(
        new AppError(401, "UNAUTHORIZED", "Authentication required")
      );
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          403,
          "FORBIDDEN",
          "You do not have permission to perform this action"
        )
      );
    }
    return next();
  };
}

module.exports = { createAuthMiddleware, requireRole };
