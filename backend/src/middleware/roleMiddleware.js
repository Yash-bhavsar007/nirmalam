import { sendError } from '../utils/response.js';

export const authorize = (...roles) => {
  // Normalize allowed roles (flatten nested arrays, trim, and lowercase)
  const allowedRoles = roles
    .flat()
    .filter(Boolean)
    .map(r => String(r).trim().toLowerCase());

  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Unauthorized. Please login first.', 401);
    }

    const userRole = String(req.user.role || '').trim().toLowerCase();

    // Check if user's role is permitted
    if (!allowedRoles.includes(userRole)) {
      console.warn(
        `[AUTHORIZATION 403] User ID ${req.user.id} (${req.user.email || 'no-email'}) with role '${userRole}' denied on [${req.method} ${req.originalUrl}]. Required: [${allowedRoles.join(', ')}]`
      );
      return sendError(
        res,
        `Access denied. Requires ${allowedRoles.join(' or ')} privileges.`,
        403
      );
    }

    next();
  };
};
