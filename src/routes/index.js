const express = require('express');
const authRoutes = require('./auth');
const equipmentRoutes = require('./equipment');
const loanRoutes = require('./loans');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/equipment', equipmentRoutes);
router.use('/loans', loanRoutes);

router.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

module.exports = router;