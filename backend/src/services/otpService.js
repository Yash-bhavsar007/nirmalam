import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { query } from '../config/database.js';

const OTP_PEPPER = process.env.OTP_PEPPER_SECRET || 'nirmalam_crypto_pepper_2026';
const JWT_SECRET = process.env.JWT_SECRET || 'nirmalam_secret_key_12345';

// Ensure table exists dynamically if not created yet
let isTableChecked = false;
const ensureOtpTable = async () => {
  if (isTableChecked) return;
  try {
    await query(`
      CREATE TABLE IF NOT EXISTS phone_otps (
        id SERIAL PRIMARY KEY,
        phone VARCHAR(25) NOT NULL,
        otp_hash VARCHAR(255) NOT NULL,
        purpose VARCHAR(50) NOT NULL,
        attempts INTEGER DEFAULT 0,
        max_attempts INTEGER DEFAULT 3,
        is_used BOOLEAN DEFAULT FALSE,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_phone_otps_lookup ON phone_otps(phone, purpose, is_used, expires_at);
    `);
    isTableChecked = true;
  } catch (err) {
    console.warn('[OTP Table Check Warning]:', err.message);
  }
};

export const otpService = {
  /**
   * Generates a high-entropy 6-digit numeric OTP
   */
  generateOTP: () => {
    return crypto.randomInt(100000, 999999).toString();
  },

  /**
   * Generates a cryptographic SHA-256 hash of the OTP + Phone + Pepper
   */
  hashOTP: (phone, otp) => {
    const clean = String(phone).replace(/\D/g, '');
    return crypto
      .createHash('sha256')
      .update(`${clean}:${otp}:${OTP_PEPPER}`)
      .digest('hex');
  },

  /**
   * Signs a short-lived Phone Verification Token for registration
   * Prevents OTP bypass & phone spoofing during registration submission
   */
  signPhoneVerificationToken: (phone, purpose = 'register_citizen') => {
    const cleanPhone = String(phone).replace(/\D/g, '');
    return jwt.sign(
      {
        phone: cleanPhone,
        purpose,
        verified: true,
        type: 'phone_verification'
      },
      JWT_SECRET,
      { expiresIn: '10m' } // 10 minutes to complete profile
    );
  },

  /**
   * Verifies Phone Verification Token and extracts verified phone
   */
  verifyPhoneToken: (token, expectedPurpose) => {
    if (!token) return null;
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (
        decoded.verified &&
        decoded.type === 'phone_verification' &&
        (!expectedPurpose || decoded.purpose === expectedPurpose)
      ) {
        return decoded.phone;
      }
      return null;
    } catch {
      return null;
    }
  },

  /**
   * Stores a newly generated OTP in PostgreSQL
   */
  saveOTP: async (phone, otp, purpose) => {
    await ensureOtpTable();
    const cleanPhone = String(phone).replace(/\D/g, '');
    const otpHash = otpService.hashOTP(cleanPhone, otp);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes TTL

    // Invalidate prior unused OTPs for this phone and purpose
    await query(
      `UPDATE phone_otps 
       SET is_used = TRUE 
       WHERE phone = $1 AND purpose = $2 AND is_used = FALSE`,
      [cleanPhone, purpose]
    );

    // Insert new OTP record
    await query(
      `INSERT INTO phone_otps (phone, otp_hash, purpose, expires_at) 
       VALUES ($1, $2, $3, $4)`,
      [cleanPhone, otpHash, purpose, expiresAt]
    );
  },

  /**
   * Verifies an OTP securely with attempt tracking and replay protection
   */
  verifyOTP: async (phone, inputOtp, purpose) => {
    await ensureOtpTable();
    const cleanPhone = String(phone).replace(/\D/g, '');
    const otpHash = otpService.hashOTP(cleanPhone, inputOtp);

    const res = await query(
      `SELECT id, otp_hash, attempts, max_attempts, expires_at 
       FROM phone_otps 
       WHERE phone = $1 AND purpose = $2 AND is_used = FALSE 
       ORDER BY created_at DESC LIMIT 1`,
      [cleanPhone, purpose]
    );

    if (res.rows.length === 0) {
      return { success: false, message: 'No active OTP found. Please request a new verification code.' };
    }

    const record = res.rows[0];

    // Check expiration
    if (new Date() > new Date(record.expires_at)) {
      await query(`UPDATE phone_otps SET is_used = TRUE WHERE id = $1`, [record.id]);
      return { success: false, message: 'Verification code has expired. Please request a new one.' };
    }

    // Check attempt lockout
    if (record.attempts >= record.max_attempts) {
      await query(`UPDATE phone_otps SET is_used = TRUE WHERE id = $1`, [record.id]);
      return { success: false, message: 'Too many incorrect attempts. This code has been voided.' };
    }

    // Check Hash Match
    if (record.otp_hash !== otpHash) {
      const remaining = record.max_attempts - (record.attempts + 1);
      await query(`UPDATE phone_otps SET attempts = attempts + 1 WHERE id = $1`, [record.id]);
      return {
        success: false,
        message: remaining > 0
          ? `Incorrect verification code. ${remaining} attempt(s) remaining.`
          : 'Incorrect verification code. Attempts exceeded, code voided.'
      };
    }

    // Success: Mark as used immediately to prevent replay
    await query(`UPDATE phone_otps SET is_used = TRUE WHERE id = $1`, [record.id]);
    return { success: true };
  }
};

export default otpService;
