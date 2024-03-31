require('dotenv').config();

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/auth');
const equipmentRoutes = require('./routes/equipment');
const friendRoutes = require('./routes/friends');
const loanRoutes = require('./routes/loans');
const { errorHandler } = require('./middleware/errorHandler');
const { startReminderScheduler } = require('./services/reminderService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
	res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/equipment', equipmentRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/loans', loanRoutes);

// Error handling middleware
app.use(errorHandler);

// Database connection and server start
const startServer = async () => {
	try {
		await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/gearlocker');
		console.log('Connected to MongoDB');

		// Start the reminder scheduler for due date notifications
		startReminderScheduler();

		app.listen(PORT, () => {
			console.log(`GearLocker API running on port ${PORT}`);
		});
	} catch (error) {
		console.error('Failed to start server:', error.message);
		process.exit(1);
	}
};

startServer();

module.exports = app;