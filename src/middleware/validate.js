const { AppError } = require('./errorHandler');
const mongoose = require('mongoose');

const validateObjectId = (paramName) => (req, res, next) => {
  const id = req.params[paramName];
  
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError(`Invalid ${paramName} format`, 400));
  }
  
  next();
};

const validateEquipmentInput = (req, res, next) => {
  const { name, category, condition } = req.body;
  const errors = [];

  if (req.method === 'POST') {
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      errors.push('Name is required and must be a non-empty string');
    }
    if (!category || typeof category !== 'string') {
      errors.push('Category is required');
    }
  }

  if (name && (typeof name !== 'string' || name.length > 200)) {
    errors.push('Name must be a string with max 200 characters');
  }

  if (condition) {
    const validConditions = ['excellent', 'good', 'fair', 'poor'];
    if (!validConditions.includes(condition)) {
      errors.push(`Condition must be one of: ${validConditions.join(', ')}`);
    }
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join('; '), 400));
  }

  next();
};

const validateLoanInput = (req, res, next) => {
  const { equipment, borrower, dueDate } = req.body;
  const errors = [];

  if (req.method === 'POST') {
    if (!equipment) {
      errors.push('Equipment ID is required');
    } else if (!mongoose.Types.ObjectId.isValid(equipment)) {
      errors.push('Invalid equipment ID format');
    }

    if (!borrower) {
      errors.push('Borrower ID is required');
    } else if (!mongoose.Types.ObjectId.isValid(borrower)) {
      errors.push('Invalid borrower ID format');
    }

    if (!dueDate) {
      errors.push('Due date is required');
    } else {
      const due = new Date(dueDate);
      if (isNaN(due.getTime())) {
        errors.push('Invalid due date format');
      } else if (due <= new Date()) {
        errors.push('Due date must be in the future');
      }
    }
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join('; '), 400));
  }

  next();
};

const validateAuthInput = (req, res, next) => {
  const { email, password, username } = req.body;
  const errors = [];
  const isRegistration = req.path.includes('register');

  if (!email || typeof email !== 'string') {
    errors.push('Email is required');
  } else {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      errors.push('Invalid email format');
    }
  }

  if (!password || typeof password !== 'string') {
    errors.push('Password is required');
  } else if (isRegistration && password.length < 6) {
    errors.push('Password must be at least 6 characters');
  }

  if (isRegistration) {
    if (!username || typeof username !== 'string' || username.trim().length < 2) {
      errors.push('Username is required and must be at least 2 characters');
    }
  }

  if (errors.length > 0) {
    return next(new AppError(errors.join('; '), 400));
  }

  next();
};

module.exports = {
  validateObjectId,
  validateEquipmentInput,
  validateLoanInput,
  validateAuthInput
};
