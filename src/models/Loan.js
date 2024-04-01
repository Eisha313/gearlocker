const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
  equipment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Equipment',
    required: true,
    index: true
  },
  lender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  borrower: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'returned', 'overdue', 'cancelled'],
    default: 'pending'
  },
  requestDate: {
    type: Date,
    default: Date.now
  },
  startDate: {
    type: Date
  },
  dueDate: {
    type: Date,
    required: [true, 'Due date is required']
  },
  returnDate: {
    type: Date
  },
  conditionOnLoan: {
    type: String,
    enum: ['excellent', 'good', 'fair', 'poor']
  },
  conditionOnReturn: {
    type: String,
    enum: ['excellent', 'good', 'fair', 'poor']
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  returnNotes: {
    type: String,
    maxlength: [500, 'Return notes cannot exceed 500 characters']
  },
  reminderSent: {
    type: Boolean,
    default: false
  },
  lastReminderDate: {
    type: Date
  }
}, {
  timestamps: true
});

loanSchema.index({ status: 1, dueDate: 1 });
loanSchema.index({ lender: 1, status: 1 });
loanSchema.index({ borrower: 1, status: 1 });

loanSchema.pre('save', function(next) {
  if (this.dueDate && this.dueDate < new Date() && this.status === 'active') {
    this.status = 'overdue';
  }
  next();
});

loanSchema.methods.approve = async function() {
  this.status = 'active';
  this.startDate = new Date();
  await this.save();
  
  const Equipment = mongoose.model('Equipment');
  await Equipment.findByIdAndUpdate(this.equipment, { isAvailable: false });
  
  return this;
};

loanSchema.methods.markReturned = async function(conditionOnReturn, returnNotes) {
  this.status = 'returned';
  this.returnDate = new Date();
  this.conditionOnReturn = conditionOnReturn;
  this.returnNotes = returnNotes;
  await this.save();
  
  const Equipment = mongoose.model('Equipment');
  await Equipment.findByIdAndUpdate(this.equipment, {
    isAvailable: true,
    condition: conditionOnReturn,
    $inc: { loanCount: 1 }
  });
  
  return this;
};

loanSchema.statics.findOverdue = function() {
  return this.find({
    status: 'active',
    dueDate: { $lt: new Date() }
  }).populate('equipment borrower lender');
};

loanSchema.statics.findPendingReminders = function(daysBeforeDue = 2) {
  const reminderDate = new Date();
  reminderDate.setDate(reminderDate.getDate() + daysBeforeDue);
  
  return this.find({
    status: 'active',
    dueDate: { $lte: reminderDate },
    reminderSent: false
  }).populate('equipment borrower lender');
};

const Loan = mongoose.model('Loan', loanSchema);

module.exports = Loan;
