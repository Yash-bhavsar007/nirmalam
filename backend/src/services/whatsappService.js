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

// In-memory debounce cache to prevent duplicate WhatsApp dispatches for the same task & worker within 30 seconds
const recentTaskDispatches = new Map();
const DEBOUNCE_WINDOW_MS = 30000;

export const shouldDispatchTaskWhatsApp = (complaintId, workerId) => {
  if (!complaintId || !workerId) return true;
  const key = `${String(complaintId).trim()}_${String(workerId).trim()}`;
  const now = Date.now();
  const lastSent = recentTaskDispatches.get(key);
  if (lastSent && (now - lastSent) < DEBOUNCE_WINDOW_MS) {
    return false; // prevent duplicate
  }
  recentTaskDispatches.set(key, now);
  // Housekeeping: remove old keys
  if (recentTaskDispatches.size > 500) {
    for (const [k, ts] of recentTaskDispatches.entries()) {
      if (now - ts > DEBOUNCE_WINDOW_MS * 2) {
        recentTaskDispatches.delete(k);
      }
    }
  }
  return true;
};

/**
 * Sends a generic WhatsApp message via UltraMsg REST API
 * @param {string} phone - Recipient phone number
 * @param {string} messageBody - Plaintext message with WhatsApp formatting
 * @param {string} priority - Priority level (default '10')
 * @returns {Promise<Object>} UltraMsg API response
 */
export const sendWhatsAppMessage = async (phone, messageBody, priority = '10') => {
  const cleanPhone = sanitizePhoneNumber(phone);
  const instanceId = (process.env.ULTRAMSG_INSTANCE_ID || '').trim();
  const token = (process.env.ULTRAMSG_TOKEN || '').trim();

  // Validate Ultramsg credentials presence
  if (!instanceId || !token || instanceId.includes('YOUR_') || token.includes('YOUR_')) {
    const errorMsg = 'WhatsApp gateway configuration error: Ultramsg Instance ID and Token are not configured in backend/.env. Please set ULTRAMSG_INSTANCE_ID and ULTRAMSG_TOKEN.';
    console.error(`[UltraMsg WhatsApp Error]: ${errorMsg}`);
    throw new Error(errorMsg);
  }

  if (!cleanPhone || cleanPhone.length < 10) {
    throw new Error(`Invalid recipient phone number: "${phone}"`);
  }

  try {
    const url = `https://api.ultramsg.com/${instanceId}/messages/chat?token=${encodeURIComponent(token)}`;
    const params = new URLSearchParams({
      token: token,
      to: cleanPhone,
      body: messageBody,
      priority: String(priority)
    });

    console.log(`[UltraMsg WhatsApp Dispatching] Sending message to +${cleanPhone} via instance ${instanceId}...`);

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

    console.log(`[UltraMsg WhatsApp Success] Message successfully dispatched to +${cleanPhone}. ID:`, data.id || data.sent || 'OK');
    return { success: true, data };
  } catch (err) {
    console.error('[WhatsApp Service Error]:', err.message);
    throw err;
  }
};

/**
 * Sends a WhatsApp OTP verification message via UltraMsg REST API
 * @param {string} phone - Recipient phone number
 * @param {string} otp - 6-digit OTP
 * @param {string} purpose - Purpose label (e.g. 'Citizen Portal', 'Worker Portal', 'Admin Portal', 'Registration')
 * @returns {Promise<Object>} UltraMsg API response
 */
export const sendWhatsAppOTPMessage = async (phone, otp, purpose = 'Authentication') => {
  const formattedPurpose = purpose.includes('admin')
    ? 'Municipal Admin Portal'
    : purpose.includes('worker')
    ? 'Sanitation Worker Portal'
    : purpose.includes('register')
    ? 'Citizen Registration'
    : 'Citizen Portal';

  const messageBody = `🌿 *Nirmalam Municipal Services*\n\nYour WhatsApp verification code for *${formattedPurpose}* is:\n\n👉 *${otp}*\n\n⏱ Valid for *5 minutes*. For security reasons, do not share this code with anyone.`;

  return await sendWhatsAppMessage(phone, messageBody, '10');
};

/**
 * Sends an automatic WhatsApp task assignment notification to a sanitation worker
 * @param {string} workerPhone - Sanitation worker phone number
 * @param {Object} taskDetails - Details about the complaint and citizen
 * @returns {Promise<Object>} UltraMsg API response
 */
export const sendTaskAssignmentWhatsAppNotification = async (workerPhone, taskDetails = {}) => {
  const {
    complaintNumber = 'New Task',
    wasteType,
    category,
    priority = 'Medium',
    description = '',
    location = '',
    address = '',
    latitude,
    longitude,
    citizenName = 'Citizen',
    citizenPhone = 'N/A'
  } = taskDetails;

  const resolvedLocation = (address || location || '').trim() || 'Reported Incident Location';
  const resolvedCategory = (wasteType || category || 'Sanitation Clearance').trim();

  // Create Google Maps location link if coordinates exist
  let mapLink = '';
  const latNum = parseFloat(latitude);
  const lngNum = parseFloat(longitude);
  if (!isNaN(latNum) && !isNaN(lngNum) && latNum !== 0 && lngNum !== 0) {
    mapLink = `https://www.google.com/maps?q=${latNum.toFixed(6)},${lngNum.toFixed(6)}`;
  } else if (resolvedLocation && resolvedLocation !== 'Reported Incident Location') {
    mapLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(resolvedLocation)}`;
  }

  let locationWithMap = resolvedLocation;
  if (mapLink) {
    locationWithMap = `${resolvedLocation}\n🗺️ *Map Link:* ${mapLink}`;
  }

  let taskInfo = `[${complaintNumber}] ${resolvedCategory} (Priority: ${priority})`;
  if (description && description.trim()) {
    taskInfo += `\n📝 *Notes:* ${description.trim()}`;
  }

  const messageBody = `🌿 *Nirmalam — New Cleaning Task Assigned*\n\n📍 *Location:* ${locationWithMap}\n👤 *Citizen:* ${citizenName || 'Citizen'}\n📞 *Mobile:* ${citizenPhone || 'N/A'}\n🧹 *Task:* ${taskInfo}\n\n⏱ *Action Required:* Please navigate to the spot, clean the site, and submit mandatory live camera photo proof.`;

  return await sendWhatsAppMessage(workerPhone, messageBody, '10');
};

export default {
  sanitizePhoneNumber,
  sendWhatsAppMessage,
  sendWhatsAppOTPMessage,
  sendTaskAssignmentWhatsAppNotification,
  shouldDispatchTaskWhatsApp
};

