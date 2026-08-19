import { query } from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import { generateToken } from '../utils/jwt.js';
import { sendSuccess, sendError } from '../utils/response.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, phone, password, role = 'citizen', address, city } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();

    // Check duplicate email
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existing.rows.length > 0) {
      return sendError(res, 'An account with this email already exists', 409);
    }

    // Generate user code based on role
    const countRes = await query('SELECT COUNT(*) FROM users');
    const seqNum = String(parseInt(countRes.rows[0].count, 10) + 1).padStart(3, '0');
    const prefix = role === 'admin' ? 'ADM' : (role === 'sanitation_worker' || role === 'driver' ? 'WRK' : 'USR');
    const userCode = `${prefix}-${seqNum}`;

    // Hash password
    const hashedPassword = await hashPassword(password);
    const department = role === 'admin' ? 'Solid Waste Management Dept.' : (role === 'sanitation_worker' || role === 'driver' ? 'Sanitation & Cleaning Field Dept.' : null);

    // Insert user without default avatar (user can upload custom photo)
    const insertRes = await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, user_code, name, email, phone, role, address, city, department, profile_image, created_at
    `, [userCode, cleanName, cleanEmail, (phone || '').trim(), hashedPassword, role, address || '', city || 'Ahmedabad', department, null]);

    const newUser = insertRes.rows[0];

    // If registered as sanitation worker, create worker record
    if (role === 'sanitation_worker' || role === 'driver') {
      const workerCode = `WRK-${String(parseInt(countRes.rows[0].count, 10) + 1).padStart(3, '0')}`;
      await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [workerCode, newUser.id, 'Central Municipal Sanitation Zone', 'Active', 5.0, 0, 0, 23.0784, 72.5081]);
    }

    // Create welcome notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES ($1, $2, $3, $4)
    `, [newUser.id, 'Welcome to Smart Waste Platform', `Hello ${newUser.name}, your account has been registered successfully!`, 'welcome']);

    // Generate JWT token
    const token = generateToken({ id: newUser.id, email: newUser.email, role: newUser.role });

    const userResponse = {
      id: newUser.user_code || `USR-${newUser.id}`,
      dbId: newUser.id,
      name: newUser.name,
      email: newUser.email,
      phone: newUser.phone,
      role: newUser.role,
      address: newUser.address,
      city: newUser.city,
      avatar: newUser.profile_image,
      joinedDate: new Date(newUser.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    };

    return sendSuccess(res, { token, user: userResponse }, 'Registration successful', 201);
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    const userRes = await query(`
      SELECT id, user_code, name, email, phone, password, role, address, city, department, profile_image, created_at
      FROM users WHERE LOWER(email) = LOWER($1)
    `, [cleanEmail]);

    if (userRes.rows.length === 0) {
      return sendError(res, 'Invalid email or password. Please verify your credentials or register a new account.', 401);
    }

    const user = userRes.rows[0];
    const isMatch = await comparePassword(password, user.password);

    if (!isMatch) {
      return sendError(res, 'Invalid email or password. Please check your password.', 401);
    }

    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    const userResponse = {
      id: user.user_code || `USR-${user.id}`,
      dbId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      address: user.address,
      city: user.city,
      department: user.department,
      avatar: user.profile_image,
      joinedDate: new Date(user.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    };

    return sendSuccess(res, { token, user: userResponse }, 'Login successful');
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = req.user;
    const userResponse = {
      id: user.user_code || `USR-${user.id}`,
      dbId: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      address: user.address,
      city: user.city,
      department: user.department,
      avatar: user.profile_image
    };
    return sendSuccess(res, userResponse, 'User retrieved');
  } catch (error) {
    next(error);
  }
};

export const logout = async (req, res) => {
  return sendSuccess(res, null, 'Logged out successfully');
};
