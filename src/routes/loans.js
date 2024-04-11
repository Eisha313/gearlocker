const express = require('express');
const Loan = require('../models/Loan');
const Equipment = require('../models/Equipment');
const User = require('../models/User');
const auth = require('../middleware/auth');

const router = express.Router();

// Create a new loan request
router.post('/', auth, async (req, res) => {
  try {
    const { equipmentId, dueDate, notes } = req.body;

    const equipment = await Equipment.findById(equipmentId).populate('owner');
    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    if (!equipment.isAvailable) {
      return res.status(400).json({ error: 'Equipment is not available for loan' });
    }

    if (equipment.owner._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ error: 'Cannot borrow your own equipment' });
    }

    // Check if borrower is a friend of the owner
    const owner = await User.findById(equipment.owner._id);
    const isFriend = owner.friends.some(
      (friendId) => friendId.toString() === req.user._id.toString()
    );

    if (!isFriend) {
      return res.status(403).json({ error: 'You must be friends with the owner to borrow equipment' });
    }

    const loan = new Loan({
      equipment: equipmentId,
      borrower: req.user._id,
      lender: equipment.owner._id,
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      notes
    });

    await loan.save();

    // Mark equipment as unavailable
    equipment.isAvailable = false;
    await equipment.save();

    await loan.populate(['equipment', 'borrower', 'lender']);

    res.status(201).json(loan);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get all loans for current user (as borrower or lender)
router.get('/', auth, async (req, res) => {
  try {
    const { role, status } = req.query;
    const query = {};

    if (role === 'borrower') {
      query.borrower = req.user._id;
    } else if (role === 'lender') {
      query.lender = req.user._id;
    } else {
      query.$or = [
        { borrower: req.user._id },
        { lender: req.user._id }
      ];
    }

    if (status) {
      query.status = status;
    }

    const loans = await Loan.find(query)
      .populate('equipment')
      .populate('borrower', 'username email')
      .populate('lender', 'username email')
      .sort({ createdAt: -1 });

    res.json(loans);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get a specific loan
router.get('/:id', auth, async (req, res) => {
  try {
    const loan = await Loan.findById(req.params.id)
      .populate('equipment')
      .populate('borrower', 'username email')
      .populate('lender', 'username email');

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    // Only allow borrower or lender to view
    if (
      loan.borrower._id.toString() !== req.user._id.toString() &&
      loan.lender._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(loan);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Return an item (borrower initiates)
router.post('/:id/return', auth, async (req, res) => {
  try {
    const loan = await Loan.findById(req.params.id);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    if (loan.borrower.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the borrower can initiate a return' });
    }

    if (loan.status !== 'active') {
      return res.status(400).json({ error: 'Loan is not active' });
    }

    loan.status = 'pending_return';
    await loan.save();

    await loan.populate(['equipment', 'borrower', 'lender']);

    res.json(loan);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Confirm return (lender confirms)
router.post('/:id/confirm-return', auth, async (req, res) => {
  try {
    const { condition, returnNotes } = req.body;
    const loan = await Loan.findById(req.params.id);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    if (loan.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can confirm a return' });
    }

    if (loan.status !== 'pending_return' && loan.status !== 'active') {
      return res.status(400).json({ error: 'Cannot confirm return for this loan' });
    }

    loan.status = 'returned';
    loan.returnedAt = new Date();
    if (returnNotes) {
      loan.notes = loan.notes ? `${loan.notes}\n\nReturn notes: ${returnNotes}` : `Return notes: ${returnNotes}`;
    }

    await loan.save();

    // Update equipment availability and condition if provided
    const equipment = await Equipment.findById(loan.equipment);
    equipment.isAvailable = true;
    if (condition) {
      equipment.condition = condition;
    }
    await equipment.save();

    await loan.populate(['equipment', 'borrower', 'lender']);

    res.json(loan);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Cancel a loan (only if still active, by either party)
router.post('/:id/cancel', auth, async (req, res) => {
  try {
    const loan = await Loan.findById(req.params.id);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    if (
      loan.borrower.toString() !== req.user._id.toString() &&
      loan.lender.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({ error: 'Access denied' });
    }

    if (loan.status !== 'active') {
      return res.status(400).json({ error: 'Can only cancel active loans' });
    }

    loan.status = 'cancelled';
    await loan.save();

    // Make equipment available again
    await Equipment.findByIdAndUpdate(loan.equipment, { isAvailable: true });

    await loan.populate(['equipment', 'borrower', 'lender']);

    res.json(loan);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Extend loan due date
router.patch('/:id/extend', auth, async (req, res) => {
  try {
    const { newDueDate } = req.body;
    const loan = await Loan.findById(req.params.id);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    if (loan.lender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'Only the lender can extend the due date' });
    }

    if (loan.status !== 'active') {
      return res.status(400).json({ error: 'Can only extend active loans' });
    }

    if (new Date(newDueDate) <= loan.dueDate) {
      return res.status(400).json({ error: 'New due date must be after current due date' });
    }

    loan.dueDate = new Date(newDueDate);
    await loan.save();

    await loan.populate(['equipment', 'borrower', 'lender']);

    res.json(loan);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Get overdue loans for current user
router.get('/status/overdue', auth, async (req, res) => {
  try {
    const loans = await Loan.find({
      $or: [
        { borrower: req.user._id },
        { lender: req.user._id }
      ],
      status: 'active',
      dueDate: { $lt: new Date() }
    })
      .populate('equipment')
      .populate('borrower', 'username email')
      .populate('lender', 'username email')
      .sort({ dueDate: 1 });

    res.json(loans);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;