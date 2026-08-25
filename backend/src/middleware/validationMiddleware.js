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
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Full name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false })
    .isLength({ max: 255 })
    .withMessage('Email exceeds maximum allowed length'),
  body('password')
    .isLength({ min: 6, max: 128 })
    .withMessage('Password must be between 6 and 128 characters long'),
  body('role')
    .optional()
    .isIn(['citizen', 'sanitation_worker', 'driver'])
    .withMessage('Public registration role must be citizen or sanitation_worker'),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Phone number is too long'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Address exceeds maximum length'),
  body('city')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('City exceeds maximum length')
];

export const loginValidationRules = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email address is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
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

