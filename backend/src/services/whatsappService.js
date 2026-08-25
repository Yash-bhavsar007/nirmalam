import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

/**
 * Formats a phone number to standard international format (digits only, e.g. 919876543210)
 */
export const sanitizePhoneNumber = (phone = '') => {
  let clean = String(phone).replace(/\D/g, '');
  // If starts with 0 and has 11 digits (e.g. 09876543210), strip the leading 0
  if (clean.length === 11 && clean.startsWith('0')) {
    clean = clean.slice(1);
  }
  // Default to +91 (India) if standard 10-digit number is provided
  if (clean.length === 10) {
    clean = '91' + clean;
  }
  return clean;
};

/**
 * Sends a WhatsApp OTP verification message via UltraMsg REST API
 * @param {string} phone - Recipient phone number
 * @param {string} otp - 6-digit OTP
 * @param {string} purpose - Purpose label (e.g. 'Citizen Portal', 'Worker Portal', 'Admin Portal', 'Registration')
 * @returns {Promise<Object>} UltraMsg API response
 */
export const sendWhatsAppOTPMessage = async (phone, otp, purpose = 'Authentication') => {
  dotenv.config({ path: path.join(__dirname, '../../.env'), override: true });
  const cleanPhone = sanitizePhoneNumber(phone);
  const instanceId = (process.env.ULTRAMSG_INSTANCE_ID || '').trim();
  const token = (process.env.ULTRAMSG_TOKEN || '').trim();

  const formattedPurpose = purpose.includes('admin')
    ? 'Municipal Admin Portal'
    : purpose.includes('worker')
    ? 'Sanitation Worker Portal'
    : purpose.includes('register')
    ? 'Citizen Registration'
    : 'Citizen Portal';

  const messageBody = `🌿 *Nirmalam Municipal Services*\n\nYour WhatsApp verification code for *${formattedPurpose}* is:\n\n👉 *${otp}*\n\n⏱ Valid for *5 minutes*. For security reasons, do not share this code with anyone.`;

  // Validate Ultramsg credentials presence
  if (!instanceId || !token || instanceId.includes('YOUR_') || token.includes('YOUR_')) {
    const errorMsg = 'WhatsApp gateway configuration error: Ultramsg Instance ID and Token are not configured in backend/.env. Please set ULTRAMSG_INSTANCE_ID and ULTRAMSG_TOKEN.';
    console.error(`[UltraMsg WhatsApp Error]: ${errorMsg}`);
    throw new Error(errorMsg);
  }

  try {
    // UltraMsg requires token as a query/GET parameter on the endpoint
    const url = `https://api.ultramsg.com/${instanceId}/messages/chat?token=${encodeURIComponent(token)}`;
    const params = new URLSearchParams({
      token: token,
      to: cleanPhone,
      body: messageBody,
      priority: '10'
    });

    console.log(`[UltraMsg WhatsApp Dispatching] Sending OTP to +${cleanPhone} via instance ${instanceId}...`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params
    });

    const data = await response.json().catch(() => null);

    if (!response.ok || !data || data.error) {
      const errorDetail = (data && (data.error || data.message)) || `HTTP ${response.status}: ${response.statusText}`;
      console.error('[UltraMsg WhatsApp Dispatch Failed]:', errorDetail, data);
      throw new Error(`Failed to send WhatsApp message via UltraMsg: ${errorDetail}`);
    }

    console.log(`[UltraMsg WhatsApp Success] Verification code successfully dispatched to +${cleanPhone}. ID:`, data.id || data.sent || 'OK');
    return { success: true, data };
  } catch (err) {
    console.error('[WhatsApp Service Error]:', err.message);
    throw err;
  }
};

export default {
  sanitizePhoneNumber,
  sendWhatsAppOTPMessage
};

