import { verifyToken } from '../utils/jwt.js';
import { query } from '../config/database.js';
import { sendError } from '../utils/response.js';

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'Authentication token missing or invalid', 401);
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);
    
    // Verify user exists in database
    const userRes = await query(
      `SELECT id, user_code, name, email, phone, role, address, city, department, profile_image 
       FROM users WHERE id = $1`,
      [decoded.id]
    );

    if (userRes.rows.length === 0) {
      return sendError(res, 'User account no longer exists', 401);
    }

    const rawUser = userRes.rows[0];
    req.user = {
      ...rawUser,
      role: String(rawUser.role || 'citizen').trim().toLowerCase()
    };
    next();
  } catch (error) {
    return sendError(res, 'Invalid authentication token', 401);
  }
};

export const authenticateOptional = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = verifyToken(token);
    const userRes = await query(
      `SELECT id, user_code, name, email, phone, role, address, city, department, profile_image 
       FROM users WHERE id = $1`,
      [decoded.id]
    );

    if (userRes.rows.length > 0) {
      const rawUser = userRes.rows[0];
      req.user = {
        ...rawUser,
        role: String(rawUser.role || 'citizen').trim().toLowerCase()
      };
    }
  } catch (error) {
    // Ignore invalid optional tokens
  }
  next();
};
