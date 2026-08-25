import { sendError } from '../utils/response.js';

/**
 * In-memory sliding-window rate limiter
 * Stores attempt timestamps per key (IP / identifier) without requiring database changes.
 */
class SlidingWindowRateLimiter {
  constructor(windowMs, maxRequests, message = 'Too many requests, please try again later.') {
    this.windowMs = windowMs;
    this.maxRequests = maxRequests;
    this.message = message;
    this.hits = new Map();

    // Clean up expired entries every 5 minutes to prevent memory leaks
    setInterval(() => {
      const now = Date.now();
      for (const [key, timestamps] of this.hits.entries()) {
        const validTimestamps = timestamps.filter(ts => now - ts < this.windowMs);
        if (validTimestamps.length === 0) {
          this.hits.delete(key);
        } else {
          this.hits.set(key, validTimestamps);
        }
      }
    }, 5 * 60 * 1000);
  }

  middleware() {
    return (req, res, next) => {
      const ip = req.ip || req.connection.remoteAddress || '127.0.0.1';
      const key = `${ip}_${req.body?.email ? String(req.body.email).trim().toLowerCase() : ''}`;
      const now = Date.now();

      const timestamps = this.hits.get(key) || [];
      const validTimestamps = timestamps.filter(ts => now - ts < this.windowMs);

      if (validTimestamps.length >= this.maxRequests) {
        const oldestTimestamp = validTimestamps[0];
        const retryAfterSeconds = Math.ceil((oldestTimestamp + this.windowMs - now) / 1000);
        res.setHeader('Retry-After', retryAfterSeconds);
        return sendError(
          res,
          `${this.message} Please try again in ${retryAfterSeconds} seconds.`,
          429
        );
      }

      validTimestamps.push(now);
      this.hits.set(key, validTimestamps);
      next();
    };
  }
}

// 1. Login rate limiter: Max 10 attempts per 15 minutes per IP/email
export const loginRateLimiter = new SlidingWindowRateLimiter(
  15 * 60 * 1000,
  10,
  'Too many login attempts detected.'
).middleware();

// 2. Register rate limiter: Max 10 registrations per hour per IP
export const registerRateLimiter = new SlidingWindowRateLimiter(
  60 * 60 * 1000,
  10,
  'Too many account registrations from this network.'
).middleware();

// 3. WhatsApp OTP rate limiter: Max 5 requests per 10 minutes per IP/phone
export const otpRateLimiter = new SlidingWindowRateLimiter(
  10 * 60 * 1000,
  5,
  'Too many WhatsApp OTP requests detected. Please wait a few minutes before trying again.'
).middleware();

export default {
  loginRateLimiter,
  registerRateLimiter,
  otpRateLimiter
};
