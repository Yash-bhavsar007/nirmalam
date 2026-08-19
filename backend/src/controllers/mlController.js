import MLService from '../services/mlService.js';
import { sendSuccess, sendError } from '../utils/response.js';
import fs from 'fs';

export const analyzeImage = async (req, res, next) => {
  try {
    let imageBuffer = null;
    let filename = 'evidence.jpg';
    let mimetype = 'image/jpeg';

    if (req.file) {
      imageBuffer = req.file.buffer || (req.file.path ? fs.readFileSync(req.file.path) : null);
      filename = req.file.originalname || req.file.filename || 'evidence.jpg';
      mimetype = req.file.mimetype || 'image/jpeg';
    } else if (req.body.photoUrl || req.body.image || req.body.photo) {
      const dataUri = req.body.photoUrl || req.body.image || req.body.photo;
      if (typeof dataUri === 'string' && dataUri.startsWith('data:image/')) {
        const matches = dataUri.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          const ext = matches[1].toLowerCase() === 'jpeg' ? 'jpg' : matches[1].toLowerCase();
          mimetype = `image/${matches[1]}`;
          filename = `scan-${Date.now()}.${ext}`;
          imageBuffer = Buffer.from(matches[2], 'base64');
        }
      }
    }

    if (!imageBuffer) {
      return sendError(res, 'Please provide an image file or base64 photo for AI analysis.', 400);
    }

    const submissionId = req.body.submissionId || req.body.submission_id || null;
    const userId = req.user ? req.user.id : (req.body.userId || req.body.user_id || null);
    const latitude = req.body.latitude ? parseFloat(req.body.latitude) : null;
    const longitude = req.body.longitude ? parseFloat(req.body.longitude) : null;

    const result = await MLService.predictEvidence({
      imageBuffer,
      filename,
      mimetype,
      submissionId,
      userId,
      latitude,
      longitude
    });

    return sendSuccess(res, result, 'AI Analysis completed successfully', 200);
  } catch (error) {
    next(error);
  }
};

export const getMLHealth = async (req, res, next) => {
  try {
    const health = await MLService.checkHealth();
    return sendSuccess(res, health, 'ML Service health check retrieved', 200);
  } catch (error) {
    next(error);
  }
};

export default {
  analyzeImage,
  getMLHealth
};
