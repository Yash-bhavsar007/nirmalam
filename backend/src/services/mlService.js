import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../../.env') });

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';

export class MLService {
  /**
   * Health check for ML Service
   */
  static async checkHealth() {
    try {
      const response = await fetch(`${ML_SERVICE_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(4000)
      });
      if (response.ok) {
        const data = await response.json();
        return { isOnline: true, ...data };
      }
      return { isOnline: false, status: 'error', statusCode: response.status };
    } catch (err) {
      return { isOnline: false, status: 'unreachable', error: err.message };
    }
  }

  /**
   * Run AI evidence verification & waste classification pipeline
   * @param {Object} params
   * @param {Buffer} params.imageBuffer - Image raw binary buffer
   * @param {string} params.filename - Original filename
   * @param {string} params.mimetype - MIME type e.g. 'image/jpeg'
   * @param {string} [params.submissionId] - Complaint / submission ID
   * @param {string|number} [params.userId] - Citizen user ID
   * @param {number} [params.latitude] - GPS Latitude
   * @param {number} [params.longitude] - GPS Longitude
   */
  static async predictEvidence({
    imageBuffer,
    filename = 'evidence.jpg',
    mimetype = 'image/jpeg',
    submissionId = null,
    userId = null,
    latitude = null,
    longitude = null,
    strict = true
  }) {
    if (!imageBuffer || !Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      throw new Error('Valid image buffer is required for AI prediction.');
    }

    try {
      const formData = new FormData();
      const imageBlob = new Blob([imageBuffer], { type: mimetype || 'image/jpeg' });
      formData.append('file', imageBlob, filename || 'evidence.jpg');

      if (submissionId) formData.append('submission_id', String(submissionId));
      if (userId) formData.append('user_id', String(userId));
      if (latitude !== null && latitude !== undefined && !isNaN(Number(latitude))) {
        formData.append('latitude', String(latitude));
      }
      if (longitude !== null && longitude !== undefined && !isNaN(Number(longitude))) {
        formData.append('longitude', String(longitude));
      }

      const response = await fetch(`${ML_SERVICE_URL}/predict`, {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(15000)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.warn(`[ML Service HTTP ${response.status}]:`, errorText);
        throw new Error(`ML Service responded with HTTP ${response.status}: ${errorText}`);
      }

      const result = await response.json();
      return {
        success: true,
        isOfflineFallback: false,
        ...result
      };
    } catch (err) {
      console.error('[ML Service Request Failed]:', err.message);
      
      if (strict) {
        return {
          success: false,
          isOfflineFallback: true,
          error: err.message,
          recommendation: 'ERROR_UNAVAILABLE',
          summary: 'AI verification service is currently unavailable.'
        };
      }

      // Resilient fallback only for non-strict requests
      return {
        success: false,
        isOfflineFallback: true,
        error: err.message,
        recommendation: 'ACCEPT_FOR_REVIEW',
        summary: 'AI Service currently offline. Submission forwarded for human collector review.',
        image: {
          valid: true,
          quality: 'unverified',
          quality_score: 1.0,
          checks: {
            brightness: 128,
            contrast: 50,
            blur_score: 100,
            is_dark: false,
            is_blurry: false,
            is_overexposed: false
          }
        },
        anti_spoofing: {
          is_spoof_suspect: false,
          is_screenshot_suspect: false,
          is_screen_recapture_suspect: false,
          moire_score: 0.0,
          has_camera_exif: false,
          exif_details: {},
          spoof_risk_score: 0.0,
          warnings: []
        },
        garbage_detection: {
          detected: true,
          confidence: 0.85,
          detected_items: 1,
          detections: []
        },
        classification: {
          category: 'unknown',
          raw_label: null,
          confidence: 0.0,
          supported_categories: [
            'plastic',
            'paper_cardboard',
            'organic',
            'metal',
            'glass',
            'mixed_waste',
            'e_waste',
            'unknown'
          ],
          probabilities: {}
        },
        duplicate_check: {
          is_duplicate: false,
          similarity_score: 0.0,
          matched_submission_id: null,
          hash: null
        },
        risk: {
          score: 0.1,
          level: 'low',
          risk_factors: ['ML Verification offline fallback']
        },
        processing_time_ms: 0
      };
    }
  }
}

export default MLService;
