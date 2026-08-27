import { query } from '../config/database.js';
import { sendSuccess, sendError } from '../utils/response.js';
import MLService from '../services/mlService.js';
import { hotspotService } from '../services/hotspotService.js';
import {
  sendTaskAssignmentWhatsAppNotification,
  shouldDispatchTaskWhatsApp
} from '../services/whatsappService.js';
import {
  evaluateProofGeofence,
  calculateHaversineDistanceMeters,
  GEOFENCE_CONFIG
} from '../utils/geoDistance.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '../../uploads');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Helper to format complaint row into frontend-compatible object
export const formatComplaint = (row, timeline = []) => {
  const formattedDate = new Date(row.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' });
  const formattedTime = new Date(row.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });

  // If image path is local filename, format full URL or relative static path
  let photo = row.image || null;
  if (photo && !photo.startsWith('http') && !photo.startsWith('data:')) {
    photo = photo.startsWith('/') ? photo : `/${photo}`;
  }

  let proof = row.proof_image || null;
  if (proof && !proof.startsWith('http') && !proof.startsWith('data:')) {
    proof = proof.startsWith('/') ? proof : `/${proof}`;
  }

  const formattedTimeline = (timeline && timeline.length > 0)
    ? timeline.map(t => ({
        status: t.status,
        date: `${new Date(t.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}, ${new Date(t.created_at).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })}`,
        createdAt: t.created_at,
        created_at: t.created_at,
        completed: true,
        note: t.remarks || `Status updated to ${t.status}`,
        updatedBy: t.updater_name || 'System'
      }))
    : [
        {
          status: 'Reported',
          date: `${formattedDate}, ${formattedTime}`,
          createdAt: row.created_at,
          created_at: row.created_at,
          completed: true,
          note: 'Complaint submitted by citizen'
        }
      ];

  // Parse ML Metadata
  let mlData = row.ml_data;
  if (typeof mlData === 'string') {
    try {
      mlData = JSON.parse(mlData);
    } catch {
      mlData = null;
    }
  }

  const aiAnalysis = {
    recommendation: row.ai_recommendation || mlData?.recommendation || 'ACCEPT_FOR_REVIEW',
    summary: mlData?.summary || null,
    category: row.ai_category || mlData?.classification?.category || row.category,
    confidence: row.ai_confidence !== null && row.ai_confidence !== undefined
      ? parseFloat(row.ai_confidence)
      : (mlData?.classification?.confidence ? parseFloat((mlData.classification.confidence * 100).toFixed(1)) : null),
    riskScore: row.ai_risk_score !== null && row.ai_risk_score !== undefined
      ? parseFloat(row.ai_risk_score)
      : (mlData?.risk?.score !== undefined ? parseFloat((mlData.risk.score).toFixed(2)) : 0.0),
    riskLevel: row.ai_risk_level || mlData?.risk?.level || 'low',
    isDuplicate: row.ai_is_duplicate !== null && row.ai_is_duplicate !== undefined
      ? Boolean(row.ai_is_duplicate)
      : Boolean(mlData?.duplicate_check?.is_duplicate),
    isSpoof: row.ai_is_spoof !== null && row.ai_is_spoof !== undefined
      ? Boolean(row.ai_is_spoof)
      : Boolean(mlData?.anti_spoofing?.is_spoof_suspect),
    detectedItems: mlData?.garbage_detection?.detected_items || (mlData?.garbage_detection?.detected ? 1 : 0),
    detections: mlData?.garbage_detection?.detections || [],
    probabilities: mlData?.classification?.probabilities || {},
    quality: mlData?.image?.quality || 'good',
    qualityScore: mlData?.image?.quality_score !== undefined ? mlData.image.quality_score : 1.0,
    checks: mlData?.image?.checks || {},
    antiSpoofing: mlData?.anti_spoofing || {},
    duplicateCheck: mlData?.duplicate_check || {},
    processingTimeMs: mlData?.processing_time_ms || 0,
    raw: mlData
  };

  const rawProofVer = mlData?.proof_verification || null;
  let computedDistance = rawProofVer?.distance_meters;
  const wLat = rawProofVer?.worker_latitude !== undefined ? parseFloat(rawProofVer.worker_latitude) : (rawProofVer?.latitude ? parseFloat(rawProofVer.latitude) : null);
  const wLng = rawProofVer?.worker_longitude !== undefined ? parseFloat(rawProofVer.worker_longitude) : (rawProofVer?.longitude ? parseFloat(rawProofVer.longitude) : null);
  const cLat = parseFloat(row.latitude) || null;
  const cLng = parseFloat(row.longitude) || null;

  if ((computedDistance === undefined || computedDistance === null) && wLat && wLng && cLat && cLng) {
    computedDistance = calculateHaversineDistanceMeters(cLat, cLng, wLat, wLng);
  }

  const proofVerification = rawProofVer ? {
    status: rawProofVer.status || (row.status === 'Completed' ? 'AUTO_VERIFIED' : null),
    geofenceTier: rawProofVer.geofence_tier || (row.status === 'Completed' ? (computedDistance !== null && computedDistance <= 30 ? 'AUTO_PASS' : 'CALIBRATED') : null),
    needsAdminReview: Boolean(rawProofVer.needs_admin_review),
    distanceMeters: computedDistance !== undefined ? computedDistance : null,
    workerLatitude: wLat,
    workerLongitude: wLng,
    workerAccuracy: rawProofVer.worker_accuracy !== undefined ? parseFloat(rawProofVer.worker_accuracy) : (rawProofVer.accuracy ? parseFloat(rawProofVer.accuracy) : null),
    citizenLatitude: cLat,
    citizenLongitude: cLng,
    location: rawProofVer.location || null,
    proofCapturedAt: rawProofVer.proof_captured_at || (row.status === 'Completed' ? row.resolved_at : null),
    proofSubmittedAt: rawProofVer.proof_submitted_at || (row.status === 'Completed' ? row.resolved_at : null),
    submittedBy: rawProofVer.submitted_by || row.driver_name || 'Sanitation Worker',
    reviewReason: rawProofVer.review_reason || null,
    rejectionReason: rawProofVer.rejection_reason || null,
    reviewedBy: rawProofVer.reviewed_by || null,
    reviewedAt: rawProofVer.reviewed_at || null,
    isLiveCapture: Boolean(rawProofVer.is_live_capture)
  } : null;

  const proofCapturedAt = proofVerification?.proofCapturedAt || (row.status === 'Completed' ? row.resolved_at : null);
  const proofSubmittedAt = proofVerification?.proofSubmittedAt || (row.status === 'Completed' ? row.resolved_at : null);

  return {
    id: row.complaint_number || `#CM${row.id}`,
    dbId: row.id,
    complaintNumber: row.complaint_number,
    wasteType: row.category,
    category: row.category,
    title: row.title || `${row.category} Waste Report`,
    description: row.description,
    location: row.address,
    address: row.address,
    latitude: parseFloat(row.latitude) || 23.0784,
    longitude: parseFloat(row.longitude) || 72.5081,
    priority: row.priority || 'Medium',
    status: row.status,
    date: formattedDate,
    time: formattedTime,
    createdAt: row.created_at,
    resolvedAt: row.resolved_at,
    proofCapturedAt,
    proofSubmittedAt,
    proofVerification,
    citizenId: row.citizen_code || `USR-${row.citizen_id}`,
    citizenName: row.citizen_name || 'Citizen',
    citizenPhone: row.citizen_phone || '',
    citizenEmail: row.citizen_email || '',
    assignedWorkerId: row.driver_code || (row.assigned_driver_id ? `WRK-${row.assigned_driver_id}` : null),
    assignedWorkerName: row.driver_name || null,
    workerPhone: row.driver_phone || null,
    assignedDriverId: row.driver_code || (row.assigned_driver_id ? `WRK-${row.assigned_driver_id}` : null),
    assignedDriverName: row.driver_name || null,
    driverPhone: row.driver_phone || null,
    vehicleNumber: row.vehicle_number || null,
    photoUrl: photo,
    proofUrl: proof,
    image: photo,
    photo_url: photo,
    proofImage: proof,
    proof_image: proof,
    remarks: row.remarks || '',
    timeline: formattedTimeline,
    creditDecision: row.credit_decision || null,
    creditDecisionReason: row.credit_decision_reason || null,
    creditDecisionBy: row.credit_decision_by || null,
    creditDecisionAt: row.credit_decision_at || null,
    creditTransactionId: row.credit_transaction_id || null,
    citizenGreenCredits: row.citizen_green_credits !== undefined ? parseInt(row.citizen_green_credits, 10) : (row.green_credits !== undefined ? parseInt(row.green_credits, 10) : 0),
    aiAnalysis
  };
};

export const createComplaint = async (req, res, next) => {
  let tempDiskPath = null;
  try {
    const { wasteType, category, description, location, address, latitude, longitude, priority = 'Medium', photoUrl } = req.body;
    const citizenId = req.user ? req.user.id : null;

    const chosenCategory = (wasteType || category || '').trim();
    if (!chosenCategory) {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        try { fs.unlinkSync(req.file.path); } catch {}
      }
      return sendError(res, 'Waste category/topic is required and must be selected manually.', 400);
    }
    const chosenAddress = (location || address || '').trim() || 'Reported Location';
    const parsedLat = (latitude !== undefined && latitude !== null && latitude !== '') ? parseFloat(latitude) : null;
    const parsedLng = (longitude !== undefined && longitude !== null && longitude !== '') ? parseFloat(longitude) : null;
    const chosenLat = !isNaN(parsedLat) && parsedLat !== null ? parsedLat : 23.0650;
    const chosenLng = !isNaN(parsedLng) && parsedLng !== null ? parsedLng : 72.5100;

    // Handle image file or base64 data
    let imageBuffer = null;
    let imageFilename = 'complaint.jpg';
    let imageMimetype = 'image/jpeg';
    let finalSavedPath = null;

    if (req.file) {
      tempDiskPath = req.file.path;
      imageFilename = req.file.originalname || req.file.filename;
      imageMimetype = req.file.mimetype || 'image/jpeg';
      if (req.file.buffer) {
        imageBuffer = req.file.buffer;
      } else if (req.file.path && fs.existsSync(req.file.path)) {
        imageBuffer = fs.readFileSync(req.file.path);
      }
    } else if (photoUrl && typeof photoUrl === 'string' && photoUrl.trim() !== '') {
      const trimmed = photoUrl.trim();
      if (trimmed.startsWith('data:image/')) {
        try {
          const matches = trimmed.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
          if (matches && matches.length === 3) {
            const ext = matches[1].toLowerCase() === 'jpeg' ? 'jpg' : matches[1].toLowerCase();
            imageFilename = `incident-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
            imageMimetype = `image/${ext}`;
            imageBuffer = Buffer.from(matches[2], 'base64');
          }
        } catch (e) {
          console.warn('Failed to parse base64 image data in createComplaint:', e.message);
        }
      } else if (trimmed.startsWith('/uploads/')) {
        const localFilePath = path.join(uploadsDir, path.basename(trimmed));
        if (fs.existsSync(localFilePath)) {
          imageBuffer = fs.readFileSync(localFilePath);
          imageFilename = path.basename(trimmed);
          tempDiskPath = localFilePath;
        }
      }
    }

    // Waste Evidence photo is required for waste reporting
    if (!imageBuffer || !Buffer.isBuffer(imageBuffer) || imageBuffer.length === 0) {
      if (tempDiskPath && fs.existsSync(tempDiskPath)) {
        try { fs.unlinkSync(tempDiskPath); } catch {}
      }
      return sendError(res, 'A clear waste photo is required to file a report.', 400);
    }

    // =========================================================================
    // STEP 1: ML VALIDATION GATE (BEFORE ANY DATABASE INSERTION)
    // =========================================================================
    const mlResult = await MLService.predictEvidence({
      imageBuffer,
      filename: imageFilename,
      mimetype: imageMimetype,
      submissionId: 'PRE_VAL_' + Date.now(),
      userId: citizenId,
      latitude: chosenLat,
      longitude: chosenLng,
      strict: false
    });

    // Handle ML Service Failure / Unprocessed image
    if (!mlResult) {
      if (tempDiskPath && fs.existsSync(tempDiskPath)) {
        try { fs.unlinkSync(tempDiskPath); } catch {}
      }
      return sendError(
        res,
        'Image processing error. Please try uploading the photo again.',
        400
      );
    }

    // Validate Criteria
    const isImageInvalid = mlResult.image && (!mlResult.image.valid || mlResult.image.quality === 'unusable');
    const isGarbageDetected =
      Boolean(mlResult.garbage_detection?.detected) ||
      (mlResult.classification?.category && mlResult.classification.category !== 'unknown') ||
      mlResult.recommendation === 'ACCEPT_FOR_REVIEW' ||
      mlResult.recommendation === 'FLAG_FOR_REVIEW' ||
      mlResult.isOfflineFallback;
    const isDuplicate = Boolean(mlResult.duplicate_check?.is_duplicate);
    const isSpoof = Boolean(mlResult.anti_spoofing?.is_spoof_suspect);

    const isRejected =
      !mlResult.isOfflineFallback &&
      (isImageInvalid ||
      isDuplicate ||
      isSpoof ||
      (!isGarbageDetected && mlResult.recommendation === 'REJECT_INVALID_IMAGE'));

    // IF REJECTED: DO NOT INSERT TO DATABASE, CLEAN UP ORPHANED FILE, RETURN 422

    if (isRejected) {
      if (tempDiskPath && fs.existsSync(tempDiskPath)) {
        try { fs.unlinkSync(tempDiskPath); } catch {}
      }

      let rejectionReason = mlResult.summary || 'Uploaded photo does not meet waste evidence verification criteria.';
      if (isDuplicate) {
        rejectionReason = 'Duplicate photo detected: This photo has already been submitted previously. Please take a fresh photo of the waste.';
      } else if (isSpoof) {
        rejectionReason = 'Suspicious image detected: Photos of computer/phone screens or screenshots are not allowed. Please take a live camera photo of the actual waste.';
      } else if (!isGarbageDetected) {
        rejectionReason = 'No waste or garbage detected in the photo. Please upload a clear photo showing the waste.';
      } else if (isImageInvalid) {
        rejectionReason = 'Image quality is too dark, blurry, or corrupted. Please capture a clear, well-lit photo.';
      }

      return res.status(422).json({
        success: false,
        code: 'IMAGE_VALIDATION_REJECTED',
        message: rejectionReason,
        recommendation: mlResult.recommendation || 'REJECT_INVALID_IMAGE',
        riskFactors: mlResult.risk?.risk_factors || [],
        mlData: mlResult
      });
    }

    // =========================================================================
    // STEP 2: IMAGE PASSED VALIDATION -> STORE FILE PERMANENTLY & PROCEED TO DB
    // =========================================================================
    if (req.file) {
      finalSavedPath = `/uploads/${req.file.filename}`;
    } else if (imageBuffer) {
      const ext = imageFilename.split('.').pop() || 'jpg';
      const finalFilename = `waste-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
      const finalFilePath = path.join(uploadsDir, finalFilename);
      fs.writeFileSync(finalFilePath, imageBuffer);
      finalSavedPath = `/uploads/${finalFilename}`;
    }

    // Auto-generate Complaint Number #CM<YEAR><000X> safely and collision-free
    const year = new Date().getFullYear();
    const prefix = `#CM${year}`;

    // Find the highest sequence number for this year to prevent collision with existing records
    const existingComplaints = await query(
      `SELECT complaint_number FROM complaints WHERE complaint_number LIKE $1`,
      [`${prefix}%`]
    );

    let maxSeq = 0;
    for (const row of existingComplaints.rows) {
      const match = (row.complaint_number || '').match(new RegExp(`^#CM${year}(\\d+)`));
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxSeq) {
          maxSeq = num;
        }
      }
    }

    if (maxSeq === 0) {
      const countRes = await query(`SELECT COUNT(*) FROM complaints`);
      maxSeq = parseInt(countRes.rows[0]?.count || '0', 10);
    }

    let nextNum = maxSeq + 1;
    let complaintNumber = `${prefix}${String(nextNum).padStart(4, '0')}`;

    // Double check loop to guarantee uniqueness against any race conditions or custom IDs
    let isUnique = false;
    while (!isUnique) {
      const existsCheck = await query(`SELECT 1 FROM complaints WHERE complaint_number = $1`, [complaintNumber]);
      if (existsCheck.rows.length === 0) {
        isUnique = true;
      } else {
        nextNum += 1;
        complaintNumber = `${prefix}${String(nextNum).padStart(4, '0')}`;
      }
    }

    const aiRecommendation = mlResult.recommendation || 'ACCEPT_FOR_REVIEW';
    const aiCategory = mlResult.classification?.category || chosenCategory;
    const aiConfidence = mlResult.classification?.confidence !== undefined
      ? parseFloat((mlResult.classification.confidence * 100).toFixed(2))
      : null;
    const aiRiskScore = mlResult.risk?.score !== undefined
      ? parseFloat((mlResult.risk.score).toFixed(2))
      : 0.0;
    const aiRiskLevel = mlResult.risk?.level || 'low';

    // Insert Complaint with validated ML metadata
    const insertRes = await query(`
      INSERT INTO complaints (
        complaint_number, citizen_id, title, description, category, priority, image, latitude, longitude, address, status,
        ml_data, ai_recommendation, ai_category, ai_confidence, ai_risk_score, ai_risk_level, ai_is_duplicate, ai_is_spoof
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'Pending', $11, $12, $13, $14, $15, $16, $17, $18)
      RETURNING id, complaint_number, citizen_id, title, description, category, priority, image, latitude, longitude, address, status, created_at,
                ml_data, ai_recommendation, ai_category, ai_confidence, ai_risk_score, ai_risk_level, ai_is_duplicate, ai_is_spoof
    `, [
      complaintNumber, citizenId, `${chosenCategory} Waste Report`, description, chosenCategory, priority, finalSavedPath, chosenLat, chosenLng, chosenAddress,
      JSON.stringify(mlResult),
      aiRecommendation,
      aiCategory,
      aiConfidence,
      aiRiskScore,
      aiRiskLevel,
      false,
      false
    ]);

    const newComplaint = insertRes.rows[0];

    // Insert initial status history
    const initialRemark = mlResult.summary
      ? `Complaint logged & AI-verified (${aiCategory}, ${aiConfidence ? `${Math.round(aiConfidence)}%` : 'verified'}). Queued for collector review.`
      : 'Complaint submitted by citizen and passed AI verification.';

    await query(`
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, 'Reported', $2, $3)
    `, [newComplaint.id, initialRemark, citizenId]);

    // Send notifications
    if (citizenId) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES ($1, 'Complaint Registered & AI Verified', $2, 'complaint_created')
      `, [citizenId, `Your complaint ${complaintNumber} has passed AI verification and is queued for collector review.`]);
    }

    // Notify admins
    const admins = await query(`SELECT id FROM users WHERE role = 'admin'`);
    for (const admin of admins.rows) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES ($1, 'New Citizen Complaint', $2, 'alert')
      `, [admin.id, `New ${priority} priority ${chosenCategory} complaint lodged at ${chosenAddress}.`]);
    }

    // Get full joined record
    const fullRes = await query(`
      SELECT c.*, 
             u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE c.id = $1
    `, [newComplaint.id]);

    const formatted = formatComplaint(fullRes.rows[0]);

    // Asynchronously forward real-time incident event to Hotspot Predictor
    if (chosenLat && chosenLng) {
      hotspotService.forwardRealtimeEvent({
        event_id: newComplaint.complaint_number || newComplaint.id,
        timestamp: newComplaint.created_at,
        latitude: chosenLat,
        longitude: chosenLng,
        event_type: 'overflow_report',
        waste_amount_kg: 15.0,
        status: 'pending'
      }).catch(() => {});
    }

    return sendSuccess(res, formatted, 'Complaint submitted successfully', 201);
  } catch (error) {
    next(error);
  }
};

export const getAllComplaints = async (req, res, next) => {
  try {
    const { status, category, priority, search } = req.query;

    let sql = `
      SELECT c.*, 
             u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email, u.green_credits AS citizen_green_credits,
             d.driver_code, d.vehicle_number, d.vehicle_type,
             du.name AS driver_name, du.phone AS driver_phone
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      LEFT JOIN drivers d ON c.assigned_driver_id = d.id
      LEFT JOIN users du ON d.user_id = du.id
      WHERE 1=1
    `;

    const params = [];

    if (status && status !== 'All') {
      params.push(status);
      sql += ` AND LOWER(c.status) = LOWER($${params.length})`;
    }

    if (category && category !== 'All') {
      params.push(category);
      sql += ` AND LOWER(c.category) = LOWER($${params.length})`;
    }

    if (priority && priority !== 'All') {
      params.push(priority);
      sql += ` AND LOWER(c.priority) = LOWER($${params.length})`;
    }

    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (
        c.complaint_number ILIKE $${params.length} OR
        c.description ILIKE $${params.length} OR
        c.address ILIKE $${params.length} OR
        c.category ILIKE $${params.length} OR
        u.name ILIKE $${params.length} OR
        du.name ILIKE $${params.length}
      )`;
    }

    sql += ` ORDER BY c.created_at DESC`;

    const complaintsRes = await query(sql, params);

    // Get timelines for all complaints
    const historyRes = await query(`
      SELECT h.*, u.name AS updater_name
      FROM complaint_status_history h
      LEFT JOIN users u ON h.updated_by = u.id
      ORDER BY h.created_at ASC
    `);

    const historyMap = {};
    historyRes.rows.forEach(h => {
      if (!historyMap[h.complaint_id]) historyMap[h.complaint_id] = [];
      historyMap[h.complaint_id].push(h);
    });

    const result = complaintsRes.rows.map(row => formatComplaint(row, historyMap[row.id] || []));

    return sendSuccess(res, result, 'Complaints retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getMyComplaints = async (req, res, next) => {
  try {
    const user = req.user;
    let sql = '';
    let params = [];

    if (user.role === 'citizen') {
      sql = `
        SELECT c.*, 
               u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email, u.green_credits AS citizen_green_credits,
               d.driver_code, d.vehicle_number, d.vehicle_type,
               du.name AS driver_name, du.phone AS driver_phone
        FROM complaints c
        LEFT JOIN users u ON c.citizen_id = u.id
        LEFT JOIN drivers d ON c.assigned_driver_id = d.id
        LEFT JOIN users du ON d.user_id = du.id
        WHERE c.citizen_id = $1
        ORDER BY c.created_at DESC
      `;
      params = [user.id];
    } else if (user.role === 'driver' || user.role === 'sanitation_worker') {
      sql = `
        SELECT c.*, 
               u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email,
               d.driver_code, d.vehicle_number, d.vehicle_type,
               du.name AS driver_name, du.phone AS driver_phone
        FROM complaints c
        LEFT JOIN users u ON c.citizen_id = u.id
        LEFT JOIN drivers d ON c.assigned_driver_id = d.id
        LEFT JOIN users du ON d.user_id = du.id
        WHERE d.user_id = $1 OR c.assigned_driver_id = $1
        ORDER BY c.created_at DESC
      `;
      params = [user.id];
    } else {
      // Admin sees all
      return getAllComplaints(req, res, next);
    }

    const complaintsRes = await query(sql, params);

    const historyRes = await query(`
      SELECT h.*, u.name AS updater_name
      FROM complaint_status_history h
      LEFT JOIN users u ON h.updated_by = u.id
      ORDER BY h.created_at ASC
    `);

    const historyMap = {};
    historyRes.rows.forEach(h => {
      if (!historyMap[h.complaint_id]) historyMap[h.complaint_id] = [];
      historyMap[h.complaint_id].push(h);
    });

    const result = complaintsRes.rows.map(row => formatComplaint(row, historyMap[row.id] || []));
    return sendSuccess(res, result, 'My complaints retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getComplaintById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

    const complaintRes = await query(`
      SELECT c.*, 
             u.user_code AS citizen_code, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email, u.green_credits AS citizen_green_credits,
             d.driver_code, d.vehicle_number, d.vehicle_type,
             du.name AS driver_name, du.phone AS driver_phone
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      LEFT JOIN drivers d ON c.assigned_driver_id = d.id
      LEFT JOIN users du ON d.user_id = du.id
      WHERE c.complaint_number ILIKE $1 
         OR c.complaint_number ILIKE $2
         OR c.complaint_number ILIKE $3
         OR CAST(c.id AS TEXT) = $1
    `, [cleanId, withHash, withoutHash]);

    if (complaintRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }

    const row = complaintRes.rows[0];

    // Fetch history
    const historyRes = await query(`
      SELECT h.*, u.name AS updater_name
      FROM complaint_status_history h
      LEFT JOIN users u ON h.updated_by = u.id
      WHERE h.complaint_id = $1
      ORDER BY h.created_at ASC
    `, [row.id]);

    const formatted = formatComplaint(row, historyRes.rows);
    return sendSuccess(res, formatted, 'Complaint retrieved successfully');
  } catch (error) {
    next(error);
  }
};

export const getComplaintHistory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

    const complaintRes = await query(`
      SELECT id FROM complaints 
      WHERE complaint_number ILIKE $1 
         OR complaint_number ILIKE $2 
         OR complaint_number ILIKE $3 
         OR CAST(id AS TEXT) = $1
    `, [cleanId, withHash, withoutHash]);

    if (complaintRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }

    const historyRes = await query(`
      SELECT h.*, u.name AS updater_name
      FROM complaint_status_history h
      LEFT JOIN users u ON h.updated_by = u.id
      WHERE h.complaint_id = $1
      ORDER BY h.created_at ASC
    `, [complaintRes.rows[0].id]);

    return sendSuccess(res, historyRes.rows, 'Complaint history retrieved');
  } catch (error) {
    next(error);
  }
};

export const updateComplaintStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;
    const { status, remarks, proofUrl, action } = req.body;
    const updaterId = req.user ? req.user.id : null;
    const isAdmin = req.user && req.user.role === 'admin';

    let proofImage = proofUrl || req.body.proof || null;
    if (req.file) {
      proofImage = `/uploads/${req.file.filename}`;
    } else if (proofImage && typeof proofImage === 'string' && proofImage.startsWith('data:image/')) {
      try {
        const matches = proofImage.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          const ext = matches[1].toLowerCase() === 'jpeg' ? 'jpg' : matches[1].toLowerCase();
          const proofFilename = `proof-${Date.now()}-${Math.round(Math.random() * 1e9)}.${ext}`;
          const proofFilePath = path.join(uploadsDir, proofFilename);
          fs.writeFileSync(proofFilePath, Buffer.from(matches[2], 'base64'));
          proofImage = `/uploads/${proofFilename}`;
        }
      } catch (e) {
        console.warn('Failed to save base64 proof image to disk:', e.message);
      }
    }

    const complaintRes = await query(`
      SELECT c.*, u.name AS citizen_name, u.phone AS citizen_phone 
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE c.complaint_number ILIKE $1 
         OR c.complaint_number ILIKE $2 
         OR c.complaint_number ILIKE $3 
         OR CAST(c.id AS TEXT) = $1
    `, [cleanId, withHash, withoutHash]);

    if (complaintRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }

    const complaint = complaintRes.rows[0];

    // Normalize mapped status
    let dbStatus = status;
    const isCompletionAttempt = (
      status === 'Resolved' ||
      status === 'Waste Collected' ||
      status === 'Completed' ||
      action === 'complete'
    );
    const isAdminApproval = isAdmin && (action === 'approve_proof' || status === 'Approve Proof');
    const isAdminRejection = isAdmin && (action === 'reject_proof' || status === 'Reject Proof');

    if (isCompletionAttempt || isAdminApproval) {
      dbStatus = 'Completed';
    } else if (isAdminRejection) {
      dbStatus = 'In Progress';
    } else if (status === 'On the Way' || status === 'On The Way' || status === 'Accepted' || status === 'In Progress') {
      dbStatus = 'In Progress';
    }

    // 1. Authorization check: Workers can only update their assigned complaints
    if (req.user && (req.user.role === 'sanitation_worker' || req.user.role === 'driver')) {
      const driverRes = await query('SELECT id FROM drivers WHERE user_id = $1', [req.user.id]);
      const driverId = driverRes.rows[0]?.id;
      const isAssigned = (
        complaint.assigned_driver_id === req.user.id ||
        (driverId && complaint.assigned_driver_id === driverId)
      );

      const taskCheck = await query(
        'SELECT 1 FROM driver_tasks WHERE complaint_id = $1 AND (driver_id = $2 OR driver_id = $3)',
        [complaint.id, req.user.id, driverId || -1]
      );

      if (!isAssigned && taskCheck.rows.length === 0) {
        return sendError(res, 'Access Denied: You are not assigned to this cleaning task.', 403);
      }
    }

    // 2. Parse existing ML & verification metadata
    let existingMl = complaint.ml_data;
    if (typeof existingMl === 'string') {
      try { existingMl = JSON.parse(existingMl); } catch { existingMl = {}; }
    } else if (!existingMl || typeof existingMl !== 'object') {
      existingMl = {};
    }

    const serverTimestamp = new Date().toISOString();

    // =========================================================================
    // 3. ADMIN REVIEW WORKFLOW (Approve or Reject Borderline Cleaning Proof)
    // =========================================================================
    if (isAdminApproval) {
      existingMl.proof_verification = {
        ...(existingMl.proof_verification || {}),
        status: 'ADMIN_APPROVED',
        needs_admin_review: false,
        reviewed_by: req.user?.name || 'Administrator',
        reviewed_at: serverTimestamp,
        review_decision: 'APPROVED',
        admin_remarks: remarks || 'Verified and approved by Municipal Administrator'
      };

      await query(`
        UPDATE complaints 
        SET status = 'Completed', 
            remarks = COALESCE($1, remarks),
            resolved_at = $2,
            ml_data = $3,
            updated_at = NOW()
        WHERE id = $4
      `, [remarks || 'Cleaning proof approved by Administrator', serverTimestamp, JSON.stringify(existingMl), complaint.id]);

      await query(`
        INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
        VALUES ($1, 'Completed', $2, $3)
      `, [complaint.id, remarks || 'Cleaning proof verified & completed by Admin', updaterId]);

      await query(`
        UPDATE driver_tasks 
        SET task_status = 'Completed', 
            completed_at = $1, 
            remarks = COALESCE($2, remarks)
        WHERE complaint_id = $3
      `, [serverTimestamp, remarks, complaint.id]);

      if (complaint.assigned_driver_id) {
        await query(`
          UPDATE drivers 
          SET completed_tasks = completed_tasks + 1,
              active_tasks = GREATEST(0, active_tasks - 1),
              updated_at = NOW()
          WHERE id = $1 OR user_id = $1
        `, [complaint.assigned_driver_id]);
      }

      if (complaint.citizen_id) {
        await query(`
          INSERT INTO notifications (user_id, title, message, type)
          VALUES ($1, 'Complaint Resolved', $2, 'status_updated')
        `, [complaint.citizen_id, `Your complaint ${complaint.complaint_number} has been verified and marked Completed.`]);
      }

      return getComplaintById(req, res, next);
    }

    if (isAdminRejection) {
      const rejectReason = remarks || 'Cleaning proof rejected by Administrator. Location or photo verification failed.';

      existingMl.proof_verification = {
        ...(existingMl.proof_verification || {}),
        status: 'ADMIN_REJECTED',
        needs_admin_review: false,
        reviewed_by: req.user?.name || 'Administrator',
        reviewed_at: serverTimestamp,
        review_decision: 'REJECTED',
        rejection_reason: rejectReason
      };

      // Reset complaint to In Progress and clear proof image so worker can retake
      await query(`
        UPDATE complaints 
        SET status = 'In Progress', 
            remarks = $1,
            proof_image = NULL,
            ml_data = $2,
            updated_at = NOW()
        WHERE id = $3
      `, [rejectReason, JSON.stringify(existingMl), complaint.id]);

      await query(`
        INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
        VALUES ($1, 'Proof Rejected', $2, $3)
      `, [complaint.id, rejectReason, updaterId]);

      // Notify worker of rejection
      if (complaint.assigned_driver_id) {
        const dRes = await query('SELECT user_id FROM drivers WHERE id = $1', [complaint.assigned_driver_id]);
        const wUserId = dRes.rows[0]?.user_id;
        if (wUserId) {
          await query(`
            INSERT INTO notifications (user_id, sender_id, title, message, type, priority, action_url)
            VALUES ($1, $2, 'Cleaning Proof Rejected - Recapture Required', $3, 'proof_rejected', 'High', '/worker/tasks')
          `, [wUserId, updaterId, `Proof for task ${complaint.complaint_number} was rejected: ${rejectReason}. Please return to the site and recapture live camera proof.`]);
        }
      }

      return getComplaintById(req, res, next);
    }

    // =========================================================================
    // 4. WORKER TASK COMPLETION WITH GPS ANTI-FRAUD GEOFENCE VERIFICATION
    // =========================================================================
    let isBorderlineReview = false;
    let geofenceSummary = null;

    if (isCompletionAttempt) {
      if (complaint.status === 'Completed' || complaint.status === 'Resolved') {
        return sendError(res, `Task ${complaint.complaint_number} has already been completed and verified.`, 409);
      }
      if (!proofImage) {
        return sendError(res, 'Live camera proof photo is mandatory to complete this task.', 400);
      }

      const workerLat = parseFloat(req.body.latitude);
      const workerLng = parseFloat(req.body.longitude);
      const workerAccuracy = parseFloat(req.body.accuracy) || 15.0;
      const citizenLat = parseFloat(complaint.latitude);
      const citizenLng = parseFloat(complaint.longitude);

      if (isNaN(workerLat) || isNaN(workerLng) || workerLat === 0 || workerLng === 0) {
        return sendError(res, 'Real-time GPS location coordinates are mandatory when submitting cleaning proof.', 400);
      }

      // Geofence Distance & Accuracy Evaluation
      const geofence = evaluateProofGeofence({
        citizenLat,
        citizenLng,
        workerLat,
        workerLng,
        workerAccuracy
      });

      geofenceSummary = geofence;

      // 4A. Automatic Rejection: Location > 75m out-of-bounds
      if (geofence.tier === 'OUT_OF_BOUNDS') {
        return res.status(422).json({
          success: false,
          code: 'GPS_OUT_OF_BOUNDS',
          message: geofence.reason,
          distanceMeters: geofence.distanceMeters,
          maxAllowedMeters: GEOFENCE_CONFIG.ADMIN_REVIEW_MAX_METERS,
          workerCoordinates: { latitude: workerLat, longitude: workerLng, accuracy: workerAccuracy },
          citizenCoordinates: { latitude: citizenLat, longitude: citizenLng }
        });
      }

      // 4B. Borderline Geofence (30m - 75m) OR Excessively Poor GPS Accuracy (> 100m) -> Admin Review
      if (geofence.needsAdminReview || geofence.tier === 'BORDERLINE') {
        isBorderlineReview = true;
        dbStatus = 'In Progress'; // Keep in progress until verified by Admin

        existingMl.proof_verification = {
          status: 'UNDER_REVIEW',
          geofence_tier: 'BORDERLINE',
          needs_admin_review: true,
          distance_meters: geofence.distanceMeters,
          worker_latitude: workerLat,
          worker_longitude: workerLng,
          worker_accuracy: workerAccuracy,
          citizen_latitude: citizenLat,
          citizen_longitude: citizenLng,
          proof_captured_at: req.body.capturedAt || req.body.proofCapturedAt || serverTimestamp,
          proof_submitted_at: serverTimestamp,
          submitted_by: req.user?.name || 'Sanitation Worker',
          submitter_role: req.user?.role || 'sanitation_worker',
          submitter_id: updaterId,
          is_live_capture: true,
          location: req.body.location || (complaint.address || complaint.location) || null,
          review_reason: geofence.reason
        };

        // Save proof image and verification metadata
        await query(`
          UPDATE complaints 
          SET remarks = COALESCE($1, remarks),
              proof_image = COALESCE($2, proof_image),
              ml_data = $3,
              updated_at = NOW()
          WHERE id = $4
        `, [remarks || `Proof submitted (${Math.round(geofence.distanceMeters || 0)}m from spot) - Pending Admin Verification`, proofImage, JSON.stringify(existingMl), complaint.id]);

        await query(`
          INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
          VALUES ($1, 'Proof Awaiting Review', $2, $3)
        `, [complaint.id, `Cleaning proof submitted (${Math.round(geofence.distanceMeters || 0)}m from site) - Pending Municipal Admin Verification`, updaterId]);

        // Notify Admins of borderline proof
        const adminRes = await query("SELECT id FROM users WHERE role = 'admin' LIMIT 5");
        for (const adm of adminRes.rows) {
          await query(`
            INSERT INTO notifications (user_id, sender_id, title, message, type, priority, action_url)
            VALUES ($1, $2, 'Cleaning Proof Review Required', $3, 'proof_review', 'High', '/admin/complaints')
          `, [adm.id, updaterId, `Task ${complaint.complaint_number} proof is borderline (${Math.round(geofence.distanceMeters || 0)}m from spot). Admin verification required.`]);
        }

        return sendSuccess(res, {
          complaintId: complaint.complaint_number,
          status: 'Under Review',
          needsAdminReview: true,
          distanceMeters: geofence.distanceMeters,
          message: geofence.reason
        }, geofence.reason);
      }

      // 4C. Automatic Pass (≤ 30m with valid accuracy)
      existingMl.proof_verification = {
        status: 'AUTO_VERIFIED',
        geofence_tier: 'AUTO_PASS',
        needs_admin_review: false,
        distance_meters: geofence.distanceMeters,
        worker_latitude: workerLat,
        worker_longitude: workerLng,
        worker_accuracy: workerAccuracy,
        citizen_latitude: citizenLat,
        citizen_longitude: citizenLng,
        proof_captured_at: req.body.capturedAt || req.body.proofCapturedAt || serverTimestamp,
        proof_submitted_at: serverTimestamp,
        submitted_by: req.user?.name || 'Sanitation Worker',
        submitter_role: req.user?.role || 'sanitation_worker',
        submitter_id: updaterId,
        is_live_capture: true,
        location: req.body.location || (complaint.address || complaint.location) || null,
        review_reason: geofence.reason
      };
    }

    // =========================================================================
    // 5. STANDARD DATABASE STATUS UPDATE (For Auto-Pass & General Status Changes)
    // =========================================================================
    const resolvedAt = (dbStatus === 'Completed') ? serverTimestamp : null;

    // Update complaint in database
    await query(`
      UPDATE complaints 
      SET status = $1, 
          remarks = COALESCE($2, remarks),
          proof_image = COALESCE($3, proof_image),
          resolved_at = COALESCE($4, resolved_at),
          ml_data = $5,
          updated_at = NOW()
      WHERE id = $6
    `, [dbStatus, remarks, proofImage, resolvedAt, JSON.stringify(existingMl), complaint.id]);

    // Insert history with authoritative server timestamp
    await query(`
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, $2, $3, $4)
    `, [complaint.id, status, remarks || `Status updated to ${status}`, updaterId]);

    // Update driver task status
    await query(`
      UPDATE driver_tasks 
      SET task_status = $1, 
          completed_at = $2, 
          remarks = COALESCE($3, remarks)
      WHERE complaint_id = $4
    `, [status, resolvedAt, remarks, complaint.id]);

    // Update worker task counters in drivers table
    if (complaint.assigned_driver_id) {
      if (dbStatus === 'Completed') {
        await query(`
          UPDATE drivers 
          SET completed_tasks = completed_tasks + 1,
              active_tasks = GREATEST(0, active_tasks - 1),
              updated_at = NOW()
          WHERE id = $1 OR user_id = $1
        `, [complaint.assigned_driver_id]);
      }
    }

    // Send notification to citizen
    if (complaint.citizen_id) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES ($1, 'Complaint Status Update', $2, 'status_updated')
      `, [complaint.citizen_id, `Your complaint ${complaint.complaint_number} status is now: ${status}.`]);
    }

    // Forward collection event to Hotspot Predictor
    if (dbStatus === 'Completed') {
      query('SELECT latitude, longitude FROM complaints WHERE id = $1', [complaint.id])
        .then(locRes => {
          if (locRes.rows.length > 0 && locRes.rows[0].latitude && locRes.rows[0].longitude) {
            hotspotService.forwardRealtimeEvent({
              event_id: `COL_${complaint.id}`,
              timestamp: new Date().toISOString(),
              latitude: parseFloat(locRes.rows[0].latitude),
              longitude: parseFloat(locRes.rows[0].longitude),
              event_type: 'collection',
              waste_amount_kg: 0.0,
              status: 'resolved'
            }).catch(() => {});
          }
        }).catch(() => {});
    }

    // Fetch updated complaint
    return getComplaintById(req, res, next);
  } catch (error) {
    next(error);
  }
};

export const assignDriver = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;
    const targetWorkerId = req.body.workerId || req.body.driverId;
    const adminId = req.user ? req.user.id : null;

    if (!targetWorkerId) {
      return sendError(res, 'Sanitation Worker ID is required for assignment', 400);
    }

    // Find complaint with citizen details
    const complaintRes = await query(`
      SELECT c.*, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email
      FROM complaints c
      LEFT JOIN users u ON c.citizen_id = u.id
      WHERE c.complaint_number ILIKE $1 
         OR c.complaint_number ILIKE $2 
         OR c.complaint_number ILIKE $3 
         OR CAST(c.id AS TEXT) = $1
    `, [cleanId, withHash, withoutHash]);

    if (complaintRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }
    const complaint = complaintRes.rows[0];

    // Find sanitation worker with phone
    const driverRes = await query(`
      SELECT d.*, u.name AS driver_name, u.phone AS driver_phone, u.id AS driver_user_id
      FROM drivers d
      LEFT JOIN users u ON d.user_id = u.id
      WHERE d.driver_code ILIKE $1 
         OR CAST(d.id AS TEXT) = $1 
         OR CAST(d.user_id AS TEXT) = $1
    `, [targetWorkerId]);

    if (driverRes.rows.length === 0) {
      return sendError(res, 'Sanitation Worker not found', 404);
    }
    const driver = driverRes.rows[0];

    // Check if worker was already assigned to prevent duplicate notifications
    const wasAlreadyAssigned = complaint.assigned_driver_id === driver.id && complaint.status === 'In Progress';

    // Update complaint
    await query(`
      UPDATE complaints 
      SET assigned_driver_id = $1, 
          status = 'In Progress', 
          updated_at = NOW()
      WHERE id = $2
    `, [driver.id, complaint.id]);

    // Insert history
    await query(`
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, 'Admin Reviewed', 'Verified and approved by Administrator', $2)
    `, [complaint.id, adminId]);

    await query(`
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, 'Sanitation Worker Assigned', $2, $3)
    `, [complaint.id, `Task assigned to Sanitation Worker ${driver.driver_name}`, adminId]);

    // Create / Update driver_tasks
    await query(`DELETE FROM driver_tasks WHERE complaint_id = $1`, [complaint.id]);
    await query(`
      INSERT INTO driver_tasks (complaint_id, driver_id, assigned_by, task_status, remarks)
      VALUES ($1, $2, $3, 'Assigned', $4)
    `, [complaint.id, driver.id, adminId, `Assigned by Municipal Admin for cleaning`]);

    // Increment active_tasks counter for driver
    await query(`
      UPDATE drivers 
      SET active_tasks = active_tasks + 1, updated_at = NOW() 
      WHERE id = $1
    `, [driver.id]);

    // In-app Notifications
    if (complaint.citizen_id) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES ($1, 'Sanitation Worker Assigned', $2, 'complaint_assigned')
      `, [complaint.citizen_id, `Sanitation Worker ${driver.driver_name} has been assigned to your complaint ${complaint.complaint_number}.`]);
    }

    if (driver.driver_user_id) {
      await query(`
        INSERT INTO notifications (user_id, title, message, type)
        VALUES ($1, 'New Cleaning Task Assigned', $2, 'task_assigned')
      `, [driver.driver_user_id, `You have been assigned new cleaning task ${complaint.complaint_number}.`]);
    }

    // Automatic WhatsApp Notification to Worker
    if (!wasAlreadyAssigned && driver.driver_phone && shouldDispatchTaskWhatsApp(complaint.id, driver.id)) {
      try {
        await sendTaskAssignmentWhatsAppNotification(driver.driver_phone, {
          complaintNumber: complaint.complaint_number || `#CM${complaint.id}`,
          category: complaint.category,
          wasteType: complaint.category,
          description: complaint.description,
          priority: complaint.priority,
          location: complaint.address,
          address: complaint.address,
          latitude: complaint.latitude,
          longitude: complaint.longitude,
          citizenName: complaint.citizen_name || 'Citizen',
          citizenPhone: complaint.citizen_phone || 'N/A',
          workerName: driver.driver_name
        });
        console.log(`[WhatsApp Task Dispatch] Successfully notified worker ${driver.driver_name} (${driver.driver_phone}) for task ${complaint.complaint_number}`);
      } catch (waErr) {
        console.error(`[WhatsApp Task Dispatch Failed] Error sending WhatsApp notification to worker for ${complaint.complaint_number}:`, waErr.message);
        // Error logged without rolling back database task assignment
      }
    }

    req.params.id = complaint.complaint_number;
    return getComplaintById(req, res, next);
  } catch (error) {
    next(error);
  }
};

export const assignWorker = assignDriver;

export const unassignWorker = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;
    const adminId = req.user ? req.user.id : null;

    // Find complaint
    const complaintRes = await query(`
      SELECT id, complaint_number, citizen_id, assigned_driver_id FROM complaints 
      WHERE complaint_number ILIKE $1 
         OR complaint_number ILIKE $2 
         OR complaint_number ILIKE $3 
         OR CAST(id AS TEXT) = $1
    `, [cleanId, withHash, withoutHash]);

    if (complaintRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found`, 404);
    }
    const complaint = complaintRes.rows[0];

    // Decrement active_tasks counter for previously assigned driver
    if (complaint.assigned_driver_id) {
      await query(`
        UPDATE drivers 
        SET active_tasks = GREATEST(0, active_tasks - 1), updated_at = NOW() 
        WHERE id = $1
      `, [complaint.assigned_driver_id]);
    }

    // Reset complaint to Pending
    await query(`
      UPDATE complaints 
      SET assigned_driver_id = NULL, 
          status = 'Pending', 
          updated_at = NOW()
      WHERE id = $1
    `, [complaint.id]);

    // Clear active driver tasks
    await query(`DELETE FROM driver_tasks WHERE complaint_id = $1`, [complaint.id]);

    // Record history
    await query(`
      INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
      VALUES ($1, 'Assignment Removed', 'Sanitation worker unassigned by Administrator; complaint returned to Pending pool', $2)
    `, [complaint.id, adminId]);

    req.params.id = complaint.complaint_number;
    return getComplaintById(req, res, next);
  } catch (error) {
    next(error);
  }
};

export const unassignDriver = unassignWorker;

export const batchAssignWorker = async (req, res, next) => {
  try {
    const { complaintIds, workerId } = req.body;
    const adminId = req.user ? req.user.id : null;

    if (!Array.isArray(complaintIds) || complaintIds.length === 0) {
      return sendError(res, 'Please select at least one complaint to assign', 400);
    }
    if (!workerId) {
      return sendError(res, 'Sanitation Worker ID is required for batch assignment', 400);
    }

    // Find worker with phone
    const driverRes = await query(`
      SELECT d.*, u.name AS driver_name, u.phone AS driver_phone, u.id AS driver_user_id
      FROM drivers d
      LEFT JOIN users u ON d.user_id = u.id
      WHERE d.driver_code ILIKE $1 
         OR CAST(d.id AS TEXT) = $1 
         OR CAST(d.user_id AS TEXT) = $1
    `, [String(workerId).trim()]);

    if (driverRes.rows.length === 0) {
      return sendError(res, 'Sanitation Worker not found', 404);
    }
    const driver = driverRes.rows[0];

    let assignedCount = 0;

    for (const rawId of complaintIds) {
      const cleanId = String(rawId).trim();
      const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
      const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

      const compRes = await query(`
        SELECT c.*, u.name AS citizen_name, u.phone AS citizen_phone, u.email AS citizen_email
        FROM complaints c
        LEFT JOIN users u ON c.citizen_id = u.id
        WHERE c.complaint_number ILIKE $1 
           OR c.complaint_number ILIKE $2 
           OR c.complaint_number ILIKE $3 
           OR CAST(c.id AS TEXT) = $1
      `, [cleanId, withHash, withoutHash]);

      if (compRes.rows.length > 0) {
        const complaint = compRes.rows[0];
        const wasAlreadyAssigned = complaint.assigned_driver_id === driver.id && complaint.status === 'In Progress';

        // Update complaint
        await query(`
          UPDATE complaints 
          SET assigned_driver_id = $1, 
              status = 'In Progress', 
              updated_at = NOW()
          WHERE id = $2
        `, [driver.id, complaint.id]);

        // Insert history
        await query(`
          INSERT INTO complaint_status_history (complaint_id, status, remarks, updated_by)
          VALUES ($1, 'Sanitation Worker Assigned', $2, $3)
        `, [complaint.id, `Task assigned to Sanitation Worker ${driver.driver_name}`, adminId]);

        // Refresh driver_tasks
        await query(`DELETE FROM driver_tasks WHERE complaint_id = $1`, [complaint.id]);
        await query(`
          INSERT INTO driver_tasks (complaint_id, driver_id, assigned_by, task_status, remarks)
          VALUES ($1, $2, $3, 'Assigned', $4)
        `, [complaint.id, driver.id, adminId, 'Assigned by Municipal Admin for cleaning']);

        assignedCount++;

        // Automatic WhatsApp Notification to Worker for this task
        if (!wasAlreadyAssigned && driver.driver_phone && shouldDispatchTaskWhatsApp(complaint.id, driver.id)) {
          try {
            await sendTaskAssignmentWhatsAppNotification(driver.driver_phone, {
              complaintNumber: complaint.complaint_number || `#CM${complaint.id}`,
              category: complaint.category,
              wasteType: complaint.category,
              description: complaint.description,
              priority: complaint.priority,
              location: complaint.address,
              address: complaint.address,
              latitude: complaint.latitude,
              longitude: complaint.longitude,
              citizenName: complaint.citizen_name || 'Citizen',
              citizenPhone: complaint.citizen_phone || 'N/A',
              workerName: driver.driver_name
            });
            console.log(`[WhatsApp Batch Task Dispatch] Successfully notified worker ${driver.driver_name} (${driver.driver_phone}) for task ${complaint.complaint_number}`);
          } catch (waErr) {
            console.error(`[WhatsApp Batch Task Dispatch Failed] Error sending WhatsApp notification to worker for ${complaint.complaint_number}:`, waErr.message);
          }
        }
      }
    }

    if (driver.driver_user_id) {
      await query(`
        INSERT INTO notifications (user_id, sender_id, title, message, type, priority, target_type, action_url, is_read)
        VALUES ($1, $2, 'New Tasks Assigned', $3, 'task_assigned', 'High', 'individual', '/worker/tasks', FALSE)
      `, [driver.driver_user_id, adminId, `${assignedCount} new cleaning tasks have been assigned to you.`]);
    }


    return sendSuccess(res, {
      assignedCount,
      workerName: driver.driver_name,
      workerCode: driver.driver_code
    }, `Successfully assigned ${assignedCount} complaints to ${driver.driver_name}!`);
  } catch (error) {
    next(error);
  }
};

export const deleteComplaint = async (req, res, next) => {
  try {
    const { id } = req.params;
    const cleanId = (id || '').trim();
    const withHash = cleanId.startsWith('#') ? cleanId : `#${cleanId}`;
    const withoutHash = cleanId.startsWith('#') ? cleanId.substring(1) : cleanId;

    let deleteRes;
    if (req.user.role === 'admin') {
      deleteRes = await query(`
        DELETE FROM complaints 
        WHERE complaint_number ILIKE $1 
           OR complaint_number ILIKE $2 
           OR complaint_number ILIKE $3 
           OR CAST(id AS TEXT) = $1
        RETURNING id
      `, [cleanId, withHash, withoutHash]);
    } else {
      deleteRes = await query(`
        DELETE FROM complaints 
        WHERE (complaint_number ILIKE $1 
           OR complaint_number ILIKE $2 
           OR complaint_number ILIKE $3 
           OR CAST(id AS TEXT) = $1)
          AND citizen_id = $4
        RETURNING id
      `, [cleanId, withHash, withoutHash, req.user.id]);
    }

    if (deleteRes.rows.length === 0) {
      return sendError(res, `Complaint ${cleanId} not found or you do not have permission to delete it`, 404);
    }

    return sendSuccess(res, true, 'Complaint deleted successfully');
  } catch (error) {
    next(error);
  }
};
