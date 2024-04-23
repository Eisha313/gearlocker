const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const loanService = require('../services/loanService');

const loanValidation = [
  body('equipmentId').isInt().withMessage('Equipment ID is required'),
  body('borrowerId').isInt().withMessage('Borrower ID is required'),
  body('dueDate').optional().isISO8601().withMessage('Invalid date format'),
  body('notes').optional().isString().trim()
];

// Create a new loan
router.post('/', auth, loanValidation, validate, async (req, res, next) => {
  try {
    const loan = await loanService.createLoan(req.user.id, req.body);
    res.status(201).json({
      message: 'Loan created successfully',
      loan
    });
  } catch (error) {
    next(error);
  }
});

// Get all loans for user
router.get('/', auth, async (req, res, next) => {
  try {
    const { type, status } = req.query;
    const loans = await loanService.getUserLoans(req.user.id, type, status);
    res.json({ loans });
  } catch (error) {
    next(error);
  }
});

// Get overdue loans
router.get('/overdue', auth, async (req, res, next) => {
  try {
    const loans = await loanService.getOverdueLoans(req.user.id);
    res.json({ loans });
  } catch (error) {
    next(error);
  }
});

// Get loan statistics
router.get('/statistics', auth, async (req, res, next) => {
  try {
    const statistics = await loanService.getLoanStatistics(req.user.id);
    res.json({ statistics });
  } catch (error) {
    next(error);
  }
});

// Get single loan
router.get('/:id', auth, async (req, res, next) => {
  try {
    const loan = await loanService.getLoanWithDetails(req.params.id);
    
    if (!loan) {
      return res.status(404).json({ message: 'Loan not found' });
    }

    if (loan.lenderId !== req.user.id && loan.borrowerId !== req.user.id) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({ loan });
  } catch (error) {
    next(error);
  }
});

// Return a loan
router.patch('/:id/return', auth, async (req, res, next) => {
  try {
    const loan = await loanService.returnLoan(req.params.id, req.user.id);
    res.json({
      message: 'Item returned successfully',
      loan
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
