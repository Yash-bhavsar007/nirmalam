import { validationResult, body } from 'express-validator';
import { sendError } from '../utils/response.js';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const formattedErrors = errors.array().map(err => ({
      field: err.path || err.param,
      message: err.msg
    }));
    return sendError(res, formattedErrors[0].message, 400, formattedErrors);
  }
  next();
};

export const registerValidationRules = [
  body('name').trim().notEmpty().withMessage('Full name is required'),
  body('email').trim().isEmail().withMessage('Valid email address is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters long'),
  body('role').optional().isIn(['citizen', 'admin', 'sanitation_worker', 'driver']).withMessage('Role must be citizen, admin, or sanitation_worker')
];

export const loginValidationRules = [
  body('email').trim().isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required')
];

export const complaintValidationRules = [
  body('description').trim().notEmpty().withMessage('Description is required')
];

export const updateStatusValidationRules = [
  body('status').trim().notEmpty().withMessage('Status is required')
];

export const assignDriverValidationRules = [
  body().custom((value, { req }) => {
    if (!req.body.workerId && !req.body.driverId) {
      throw new Error('Sanitation Worker ID is required');
    }
    return true;
  })
];

export const assignWorkerValidationRules = assignDriverValidationRules;
