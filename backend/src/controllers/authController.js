import { query } from '../config/database.js';
import { hashPassword, comparePassword } from '../utils/hash.js';
import { generateToken } from '../utils/jwt.js';
import { sendSuccess, sendError } from '../utils/response.js';

export const register = async (req, res, next) => {
  try {
    const { name, email, phone, password, role = 'citizen', address, city } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    const cleanPhone = (phone || '').trim();
    const cleanAddress = (address || '').trim();
    const cleanCity = (city || '').trim() || 'Ahmedabad';

    // Enforce public self-registration role: only 'citizen' or 'sanitation_worker' permitted
    const assignedRole = (role === 'sanitation_worker' || role === 'driver') ? 'sanitation_worker' : 'citizen';

    // Check duplicate email case-insensitively
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existing.rows.length > 0) {
      return sendError(res, 'An account with this email address already exists. Please login instead.', 409);
    }

    // Generate unique user code based on role
    const prefix = assignedRole === 'sanitation_worker' ? 'WRK' : 'USR';
    const existingUsers = await query(`SELECT user_code FROM users WHERE user_code LIKE $1`, [`${prefix}-%`]);
    let maxUserSeq = 0;
    for (const u of existingUsers.rows) {
      const match = (u.user_code || '').match(new RegExp(`^${prefix}-(\\d+)`));
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxUserSeq) maxUserSeq = num;
      }
    }
    let nextUserNum = maxUserSeq + 1;
    let userCode = `${prefix}-${String(nextUserNum).padStart(3, '0')}`;
    let userCodeUnique = false;
    while (!userCodeUnique) {
      const chk = await query(`SELECT 1 FROM users WHERE user_code = $1`, [userCode]);
      if (chk.rows.length === 0) {
        userCodeUnique = true;
      } else {
        nextUserNum += 1;
        userCode = `${prefix}-${String(nextUserNum).padStart(3, '0')}`;
      }
    }

    // Secure password hashing
    const hashedPassword = await hashPassword(password);
    const department = assignedRole === 'sanitation_worker' ? 'Sanitation & Cleaning Field Dept.' : null;

    // Insert user without default avatar (user can upload custom photo)
    const insertRes = await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, profile_image)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING id, user_code, name, email, phone, role, address, city, department, profile_image, created_at
    `, [userCode, cleanName, cleanEmail, cleanPhone, hashedPassword, assignedRole, cleanAddress, cleanCity, department, null]);

    const newUser = insertRes.rows[0];

    // If registered as sanitation worker, create worker record
    if (assignedRole === 'sanitation_worker') {
      const existingDrivers = await query(`SELECT driver_code FROM drivers WHERE driver_code LIKE 'WRK-%' OR driver_code LIKE 'DRV-%'`);
      let maxDriverSeq = 0;
      for (const d of existingDrivers.rows) {
        const match = (d.driver_code || '').match(/^(?:WRK|DRV)-(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxDriverSeq) maxDriverSeq = num;
        }
      }
      let nextDriverNum = maxDriverSeq + 1;
      let workerCode = `WRK-${String(nextDriverNum).padStart(3, '0')}`;
      let workerCodeUnique = false;
      while (!workerCodeUnique) {
        const chk = await query(`SELECT 1 FROM drivers WHERE driver_code = $1`, [workerCode]);
        if (chk.rows.length === 0) {
          workerCodeUnique = true;
        } else {
          nextDriverNum += 1;
          workerCode = `WRK-${String(nextDriverNum).padStart(3, '0')}`;
        }
      }
      await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [workerCode, newUser.id, 'Central Municipal Sanitation Zone', 'Active', 5.0, 0, 0, 23.0784, 72.5081]);
    }

    // Create welcome notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES ($1, $2, $3, $4)
    `, [newUser.id, 'Welcome to Nirmalam Platform', `Hello ${newUser.name}, your account has been registered successfully!`, 'welcome']);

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
      joinedDate: new Date(newUser.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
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

    if (!cleanEmail || !password) {
      return sendError(res, 'Email and password are required', 400);
    }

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
      return sendError(res, 'Invalid email or password. Please check your credentials.', 401);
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
      joinedDate: new Date(user.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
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

/**
 * -------------------------------------------------------------------
 * WHATSAPP OTP AUTHENTICATION & ANTI-BYPASS CONTROLLERS
 * -------------------------------------------------------------------
 */
import { sendWhatsAppOTPMessage, sanitizePhoneNumber } from '../services/whatsappService.js';
import { otpService } from '../services/otpService.js';

/**
 * Helper to match user by sanitized phone number
 */
export const findUserByPhone = async (phone) => {
  const targetClean = sanitizePhoneNumber(phone);
  const targetLast10 = targetClean.slice(-10);

  const res = await query(`
    SELECT id, user_code, name, email, phone, role, address, city, department, profile_image, created_at 
    FROM users
  `);

  return res.rows.find(u => {
    if (!u.phone) return false;
    const uClean = sanitizePhoneNumber(u.phone);
    if (uClean === targetClean) return true;
    const uDigits = String(u.phone).replace(/\D/g, '');
    if (uDigits === targetClean) return true;
    if (uDigits.length >= 10 && targetClean.length >= 10) {
      if (uDigits.slice(-10) === targetLast10) return true;
    }
    return false;
  }) || null;
};

/**
 * 1. Request WhatsApp OTP
 * Dispatches 6-digit verification code to recipient's WhatsApp
 */
export const requestWhatsAppOTP = async (req, res, next) => {
  try {
    const { phone, email, purpose = 'login', portalRole = 'citizen' } = req.body;
    if (!phone) {
      return sendError(res, 'Phone number is required.', 400);
    }

    const cleanPhone = sanitizePhoneNumber(phone);
    if (!cleanPhone || cleanPhone.length < 10) {
      return sendError(res, 'Please provide a valid phone number with country code.', 400);
    }

    const resolvedPurpose = `${purpose}_${portalRole}`;

    // Step 1: Validate account state according to purpose
    const existingUser = await findUserByPhone(cleanPhone);

    if (purpose === 'login') {
      if (!existingUser) {
        return sendError(res, 'No registered account found with this phone number. Please register first.', 404);
      }

      // Enforce strict portal access: Prevent unauthorized role escalation
      const userRole = String(existingUser.role || 'citizen').trim().toLowerCase();
      const targetRole = String(portalRole).trim().toLowerCase();

      if (targetRole === 'admin' && userRole !== 'admin') {
        return sendError(res, 'Access Denied: Administrator privileges required for this portal.', 403);
      }
      if (targetRole === 'sanitation_worker' && userRole !== 'sanitation_worker' && userRole !== 'driver') {
        return sendError(res, 'Access Denied: Sanitation Worker credentials required.', 403);
      }
      if (targetRole === 'citizen' && userRole !== 'citizen' && userRole !== 'admin') {
        return sendError(res, 'Access Denied: Citizen account required.', 403);
      }
    } else if (purpose === 'register') {
      if (existingUser) {
        return sendError(res, 'This phone number is already registered. Please login instead.', 409);
      }

      if (email && String(email).trim()) {
        const cleanEmail = String(email).trim().toLowerCase();
        const existingEmail = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
        if (existingEmail.rows.length > 0) {
          return sendError(res, 'An account with this email address already exists. Please login instead.', 409);
        }
      }
    }

    // Step 2: Generate secure OTP
    const otp = otpService.generateOTP();

    // Step 3: Send via Ultramsg WhatsApp instance FIRST to ensure delivery before saving
    await sendWhatsAppOTPMessage(cleanPhone, otp, resolvedPurpose);

    // Step 4: Persist OTP in database only after successful delivery
    await otpService.saveOTP(cleanPhone, otp, resolvedPurpose);

    return sendSuccess(
      res,
      { phone: cleanPhone, purpose: resolvedPurpose },
      `Verification code sent to your WhatsApp number (+${cleanPhone})`
    );
  } catch (error) {
    next(error);
  }
};

/**
 * 2. Verify WhatsApp OTP for Registration
 * Issues a cryptographically signed Phone Verification Token upon success
 */
export const verifyOtpForRegistration = async (req, res, next) => {
  try {
    const { phone, otp, role = 'citizen' } = req.body;
    if (!phone || !otp) {
      return sendError(res, 'Phone and 6-digit verification code are required.', 400);
    }

    const cleanPhone = sanitizePhoneNumber(phone);
    const assignedRole = (role === 'sanitation_worker' || role === 'driver') ? 'sanitation_worker' : 'citizen';
    const purpose = `register_${assignedRole}`;

    const verifyResult = await otpService.verifyOTP(cleanPhone, otp, purpose);
    if (!verifyResult.success) {
      return sendError(res, verifyResult.message, 400);
    }

    // Generate signed Phone Verification Token (Valid for 10 minutes)
    const phoneVerificationToken = otpService.signPhoneVerificationToken(cleanPhone, purpose);

    return sendSuccess(
      res,
      {
        verified: true,
        phone: cleanPhone,
        phoneVerificationToken
      },
      'Phone number verified successfully! You may now complete your registration.'
    );
  } catch (error) {
    next(error);
  }
};

/**
 * 3. Complete Registration with Verified Phone Token (Anti-Bypass)
 * Extracts the verified phone number directly from the cryptographic token
 */
export const registerWithVerifiedPhone = async (req, res, next) => {
  try {
    const { phoneVerificationToken, name, email, password, role = 'citizen', address, city } = req.body;

    if (!phoneVerificationToken) {
      return sendError(res, 'Security violation: WhatsApp phone verification is mandatory.', 403);
    }

    const assignedRole = (role === 'sanitation_worker' || role === 'driver') ? 'sanitation_worker' : 'citizen';
    const expectedPurpose = `register_${assignedRole}`;

    // Cryptographically extract verified phone
    const verifiedPhone = otpService.verifyPhoneToken(phoneVerificationToken, expectedPurpose);
    if (!verifiedPhone) {
      return sendError(res, 'Verification session has expired or is invalid. Please verify phone again.', 401);
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanName = (name || '').trim();
    const cleanAddress = (address || '').trim();
    const cleanCity = (city || '').trim() || 'Ahmedabad';

    // Check duplicate email
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existing.rows.length > 0) {
      return sendError(res, 'An account with this email address already exists. Please login.', 409);
    }

    // Generate unique user code
    const prefix = assignedRole === 'sanitation_worker' ? 'WRK' : 'USR';
    const existingUsers = await query(`SELECT user_code FROM users WHERE user_code LIKE $1`, [`${prefix}-%`]);
    let maxUserSeq = 0;
    for (const u of existingUsers.rows) {
      const match = (u.user_code || '').match(new RegExp(`^${prefix}-(\\d+)`));
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxUserSeq) maxUserSeq = num;
      }
    }
    let nextUserNum = maxUserSeq + 1;
    let userCode = `${prefix}-${String(nextUserNum).padStart(3, '0')}`;
    let userCodeUnique = false;
    while (!userCodeUnique) {
      const chk = await query(`SELECT 1 FROM users WHERE user_code = $1`, [userCode]);
      if (chk.rows.length === 0) {
        userCodeUnique = true;
      } else {
        nextUserNum += 1;
        userCode = `${prefix}-${String(nextUserNum).padStart(3, '0')}`;
      }
    }

    const hashedPassword = await hashPassword(password);
    const department = assignedRole === 'sanitation_worker' ? 'Sanitation & Cleaning Field Dept.' : null;
    const formattedPhoneDisplay = `+${verifiedPhone.slice(0, 2)} ${verifiedPhone.slice(2)}`;

    // Insert user with is_phone_verified = true
    const insertRes = await query(`
      INSERT INTO users (user_code, name, email, phone, password, role, address, city, department, is_phone_verified)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
      RETURNING id, user_code, name, email, phone, role, address, city, department, profile_image, created_at
    `, [userCode, cleanName, cleanEmail, formattedPhoneDisplay, hashedPassword, assignedRole, cleanAddress, cleanCity, department]);

    const newUser = insertRes.rows[0];

    // If registered as worker, create driver record
    if (assignedRole === 'sanitation_worker') {
      const existingDrivers = await query(`SELECT driver_code FROM drivers WHERE driver_code LIKE 'WRK-%' OR driver_code LIKE 'DRV-%'`);
      let maxDriverSeq = 0;
      for (const d of existingDrivers.rows) {
        const match = (d.driver_code || '').match(/^(?:WRK|DRV)-(\d+)/);
        if (match) {
          const num = parseInt(match[1], 10);
          if (!isNaN(num) && num > maxDriverSeq) maxDriverSeq = num;
        }
      }
      let nextDriverNum = maxDriverSeq + 1;
      let workerCode = `WRK-${String(nextDriverNum).padStart(3, '0')}`;
      await query(`
        INSERT INTO drivers (driver_code, user_id, zone, availability_status, rating, completed_tasks, active_tasks, latitude, longitude)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [workerCode, newUser.id, 'Central Municipal Sanitation Zone', 'Active', 5.0, 0, 0, 23.0784, 72.5081]);
    }

    // Welcome notification
    await query(`
      INSERT INTO notifications (user_id, title, message, type)
      VALUES ($1, $2, $3, $4)
    `, [newUser.id, 'Welcome to Nirmalam Platform', `Hello ${newUser.name}, your account is verified and ready!`, 'welcome']);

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
      department: newUser.department,
      avatar: newUser.profile_image,
      joinedDate: new Date(newUser.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
    };

    return sendSuccess(res, { token, user: userResponse }, 'Registration and phone verification completed successfully!', 201);
  } catch (error) {
    next(error);
  }
};

/**
 * 4. Login via WhatsApp OTP
 * Authenticates Citizen, Sanitation Worker, or Admin with portal role enforcement
 */
export const loginWithWhatsAppOTP = async (req, res, next) => {
  try {
    const { phone, otp, portalRole = 'citizen' } = req.body;
    if (!phone || !otp) {
      return sendError(res, 'Phone and 6-digit OTP code are required.', 400);
    }

    const cleanPhone = sanitizePhoneNumber(phone);
    const purpose = `login_${portalRole}`;

    // Verify OTP
    const verifyResult = await otpService.verifyOTP(cleanPhone, otp, purpose);
    if (!verifyResult.success) {
      return sendError(res, verifyResult.message, 400);
    }

    // Find user
    const user = await findUserByPhone(cleanPhone);
    if (!user) {
      return sendError(res, 'User account no longer exists.', 404);
    }

    // Portal Role Authorization
    const userRole = String(user.role || 'citizen').trim().toLowerCase();
    const targetRole = String(portalRole).trim().toLowerCase();

    if (targetRole === 'admin' && userRole !== 'admin') {
      return sendError(res, 'Access Denied: Administrator privileges required for this portal.', 403);
    }
    if (targetRole === 'sanitation_worker' && userRole !== 'sanitation_worker' && userRole !== 'driver') {
      return sendError(res, 'Access Denied: Sanitation Worker credentials required.', 403);
    }

    // Issue JWT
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
      joinedDate: new Date(user.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
    };

    return sendSuccess(res, { token, user: userResponse }, 'Authentication successful via WhatsApp OTP');
  } catch (error) {
    next(error);
  }
};

