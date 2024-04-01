const mongoose = require('mongoose');

const equipmentSchema = new mongoose.Schema({
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Equipment name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  description: {
    type: String,
    trim: true,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'camping',
      'sports',
      'tools',
      'electronics',
      'kitchen',
      'outdoor',
      'music',
      'photography',
      'other'
    ],
    default: 'other'
  },
  condition: {
    type: String,
    enum: ['excellent', 'good', 'fair', 'poor'],
    default: 'good'
  },
  isAvailable: {
    type: Boolean,
    default: true
  },
  isLendable: {
    type: Boolean,
    default: true
  },
  images: [{
    url: String,
    publicId: String
  }],
  purchaseDate: {
    type: Date
  },
  estimatedValue: {
    type: Number,
    min: [0, 'Value cannot be negative']
  },
  notes: {
    type: String,
    maxlength: [1000, 'Notes cannot exceed 1000 characters']
  },
  loanCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

equipmentSchema.index({ name: 'text', description: 'text' });
equipmentSchema.index({ category: 1, isAvailable: 1 });

equipmentSchema.methods.toJSON = function() {
  const equipment = this.toObject();
  return equipment;
};

equipmentSchema.statics.findByOwner = function(ownerId, options = {}) {
  const query = this.find({ owner: ownerId });
  
  if (options.category) {
    query.where('category').equals(options.category);
  }
  
  if (options.available !== undefined) {
    query.where('isAvailable').equals(options.available);
  }
  
  return query.sort({ createdAt: -1 });
};

const Equipment = mongoose.model('Equipment', equipmentSchema);

module.exports = Equipment;
