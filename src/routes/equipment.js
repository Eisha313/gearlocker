const express = require('express');
const Equipment = require('../models/Equipment');
const auth = require('../middleware/auth');

const router = express.Router();

// Get all equipment for current user
router.get('/', auth, async (req, res) => {
  try {
    const { category, condition, available } = req.query;
    const query = { owner: req.user._id };

    if (category) {
      query.category = category;
    }
    if (condition) {
      query.condition = condition;
    }
    if (available === 'true') {
      query.isAvailable = true;
    } else if (available === 'false') {
      query.isAvailable = false;
    }

    const equipment = await Equipment.find(query).sort({ createdAt: -1 });
    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

// Get single equipment item
router.get('/:id', auth, async (req, res) => {
  try {
    const equipment = await Equipment.findOne({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    res.json(equipment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

// Create new equipment
router.post('/', auth, async (req, res) => {
  try {
    const { name, description, category, condition, tags, images } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Equipment name is required' });
    }

    const equipment = new Equipment({
      name,
      description,
      category,
      condition,
      tags,
      images,
      owner: req.user._id
    });

    await equipment.save();
    res.status(201).json(equipment);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to create equipment' });
  }
});

// Update equipment
router.put('/:id', auth, async (req, res) => {
  try {
    const allowedUpdates = ['name', 'description', 'category', 'condition', 'tags', 'images', 'isAvailable'];
    const updates = {};

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    const equipment = await Equipment.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      updates,
      { new: true, runValidators: true }
    );

    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    res.json(equipment);
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Failed to update equipment' });
  }
});

// Delete equipment
router.delete('/:id', auth, async (req, res) => {
  try {
    const equipment = await Equipment.findOneAndDelete({
      _id: req.params.id,
      owner: req.user._id
    });

    if (!equipment) {
      return res.status(404).json({ error: 'Equipment not found' });
    }

    res.json({ message: 'Equipment deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete equipment' });
  }
});

// Get equipment categories
router.get('/meta/categories', auth, async (req, res) => {
  try {
    const categories = await Equipment.distinct('category', { owner: req.user._id });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Get equipment by category with counts
router.get('/meta/stats', auth, async (req, res) => {
  try {
    const stats = await Equipment.aggregate([
      { $match: { owner: req.user._id } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          available: {
            $sum: { $cond: ['$isAvailable', 1, 0] }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const totalItems = stats.reduce((acc, cat) => acc + cat.count, 0);
    const totalAvailable = stats.reduce((acc, cat) => acc + cat.available, 0);

    res.json({
      total: totalItems,
      available: totalAvailable,
      onLoan: totalItems - totalAvailable,
      byCategory: stats
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});

module.exports = router;
