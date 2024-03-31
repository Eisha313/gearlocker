const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
	email: {
		type: String,
		required: [true, 'Email is required'],
		unique: true,
		lowercase: true,
		trim: true,
		match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
	},
	password: {
		type: String,
		required: [true, 'Password is required'],
		minlength: [8, 'Password must be at least 8 characters'],
		select: false
	},
	name: {
		type: String,
		required: [true, 'Name is required'],
		trim: true,
		maxlength: [100, 'Name cannot exceed 100 characters']
	},
	friends: [{
		type: mongoose.Schema.Types.ObjectId,
		ref: 'User'
	}],
	friendRequests: {
		sent: [{
			user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
			sentAt: { type: Date, default: Date.now }
		}],
		received: [{
			user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
			receivedAt: { type: Date, default: Date.now }
		}]
	},
	stats: {
		totalItemsLent: { type: Number, default: 0 },
		totalItemsBorrowed: { type: Number, default: 0 },
		onTimeReturns: { type: Number, default: 0 },
		lateReturns: { type: Number, default: 0 }
	}
}, {
	timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
	if (!this.isModified('password')) return next();
	this.password = await bcrypt.hash(this.password, 12);
	next();
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
	return bcrypt.compare(candidatePassword, this.password);
};

// Calculate reliability score (percentage of on-time returns)
userSchema.methods.getReliabilityScore = function() {
	const totalReturns = this.stats.onTimeReturns + this.stats.lateReturns;
	if (totalReturns === 0) return null;
	return Math.round((this.stats.onTimeReturns / totalReturns) * 100);
};

// Remove sensitive data when converting to JSON
userSchema.methods.toJSON = function() {
	const user = this.toObject();
	delete user.password;
	return user;
};

module.exports = mongoose.model('User', userSchema);