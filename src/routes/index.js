const express = require('express');
const authRoutes = require('./auth');
const equipmentRoutes = require('./equipment');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/equipment', equipmentRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;
