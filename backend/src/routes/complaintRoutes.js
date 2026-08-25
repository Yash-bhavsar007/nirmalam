import { Router } from 'express';
import {
  createComplaint,
  getAllComplaints,
  getMyComplaints,
  getComplaintById,
  getComplaintHistory,
  updateComplaintStatus,
  assignDriver,
  assignWorker,
  unassignWorker,
  batchAssignWorker,
  deleteComplaint
} from '../controllers/complaintController.js';
import { authenticate } from '../middleware/authMiddleware.js';
import { authorize } from '../middleware/roleMiddleware.js';
import { upload } from '../middleware/uploadMiddleware.js';
import { complaintValidationRules, updateStatusValidationRules, assignDriverValidationRules, validate } from '../middleware/validationMiddleware.js';

import { analyzeImage } from '../controllers/mlController.js';

const router = Router();

// AI Instant Pre-scan for waste image
router.post('/ai-scan', upload.single('photo'), analyzeImage);

// Public / Citizen endpoint to create complaint with optional image upload
router.post('/', authenticate, upload.single('photo'), complaintValidationRules, validate, createComplaint);

// User's own complaints
router.get('/my', authenticate, getMyComplaints);

// List all complaints (with query filters)
router.get('/', authenticate, getAllComplaints);

// Batch assignment of complaints to worker (Admin only)
router.post('/batch-assign-worker', authenticate, authorize('admin'), batchAssignWorker);

// Get single complaint by ID or complaint_number
router.get('/:id', authenticate, getComplaintById);

// Get timeline history
router.get('/:id/history', authenticate, getComplaintHistory);

// Update complaint status (Sanitation Worker or Admin)
router.put('/:id/status', authenticate, authorize('sanitation_worker', 'driver', 'admin'), upload.single('proof'), updateStatusValidationRules, validate, updateComplaintStatus);
router.patch('/:id/status', authenticate, authorize('sanitation_worker', 'driver', 'admin'), upload.single('proof'), updateStatusValidationRules, validate, updateComplaintStatus);

// Assign / Reassign sanitation worker (Admin only)
router.put('/:id/assign', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignWorker);
router.patch('/:id/assign', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignWorker);
router.put('/:id/assign-worker', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignWorker);
router.patch('/:id/assign-worker', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignWorker);
router.put('/:id/assign-driver', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignDriver);
router.patch('/:id/assign-driver', authenticate, authorize('admin'), assignDriverValidationRules, validate, assignDriver);

// Unassign sanitation worker (Admin only)
router.put('/:id/unassign-worker', authenticate, authorize('admin'), unassignWorker);
router.patch('/:id/unassign-worker', authenticate, authorize('admin'), unassignWorker);
router.delete('/:id/assign-worker', authenticate, authorize('admin'), unassignWorker);

// Delete complaint (Admin or Citizen owner)
router.delete('/:id', authenticate, authorize('admin', 'citizen'), deleteComplaint);

export default router;
