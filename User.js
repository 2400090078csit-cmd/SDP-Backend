const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    minlength: [3, 'Username must be at least 3 characters'],
    maxlength: [30, 'Username cannot exceed 30 characters'],
    match: [/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  role: {
    type: String,
    enum: ['farmer', 'expert', 'public', 'admin'],
    required: [true, 'Role is required'],
    default: 'public'
  },
  profile: {
    avatar: {
      type: String,
      default: ''
    },
    bio: {
      type: String,
      maxlength: [500, 'Bio cannot exceed 500 characters']
    },
    phone: {
      type: String,
      match: [/^[\+]?[(]?[0-9]{1,3}[)]?[-\s\.]?[(]?[0-9]{1,4}[)]?[-\s\.]?[0-9]{1,4}[-\s\.]?[0-9]{1,9}$/, 'Please enter a valid phone number']
    },
    location: {
      address: String,
      city: String,
      state: String,
      country: String,
      coordinates: {
        lat: Number,
        lng: Number
      }
    }
  },
  // Farmer specific fields
  farmerProfile: {
    farmSize: {
      type: Number,
      min: 0
    },
    farmType: {
      type: String,
      enum: ['organic', 'conventional', 'mixed', 'hydroponic', 'other']
    },
    mainCrops: [String],
    yearsOfExperience: {
      type: Number,
      min: 0,
      max: 100
    },
    certifications: [String],
    farmName: String
  },
  // Expert specific fields
  expertProfile: {
    specialization: [String],
    qualifications: [String],
    experience: {
      type: Number,
      min: 0
    },
    institution: String,
    verified: {
      type: Boolean,
      default: false
    },
    rating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    totalConsultations: {
      type: Number,
      default: 0
    }
  },
  isEmailVerified: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date
  },
  preferences: {
    notifications: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      sms: { type: Boolean, default: false }
    },
    language: {
      type: String,
      default: 'en'
    },
    timezone: {
      type: String,
      default: 'UTC'
    }
  },
  resetPasswordToken: String,
  resetPasswordExpire: Date,
  emailVerificationToken: String,
  emailVerificationExpire: Date
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'profile.location.city': 1 });
userSchema.index({ 'farmerProfile.mainCrops': 1 });
userSchema.index({ 'expertProfile.specialization': 1 });

// Virtual for user's full profile
userSchema.virtual('fullProfile').get(function() {
  return {
    ...this.toObject(),
    farmerProfile: this.role === 'farmer' ? this.farmerProfile : undefined,
    expertProfile: this.role === 'expert' ? this.expertProfile : undefined
  };
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();
  
  try {
    // Hash password with cost of 12
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (error) {
    next(error);
  }
});

// Pre-save middleware to update lastLogin
userSchema.pre('save', function(next) {
  if (this.isNew) {
    this.lastLogin = new Date();
  }
  next();
});

// Instance method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Instance method to get public profile
userSchema.methods.getPublicProfile = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.resetPasswordToken;
  delete userObject.resetPasswordExpire;
  delete userObject.emailVerificationToken;
  delete userObject.emailVerificationExpire;
  return userObject;
};

// Static method to find users by role and location
userSchema.statics.findByRoleAndLocation = function(role, location) {
  return this.find({
    role: role,
    'profile.location.city': location,
    isActive: true
  });
};

// Static method to get experts by specialization
userSchema.statics.findExpertsBySpecialization = function(specialization) {
  return this.find({
    role: 'expert',
    'expertProfile.specialization': specialization,
    'expertProfile.verified': true,
    isActive: true
  });
};

// Static method to get farmers by crop type
userSchema.statics.findFarmersByCrop = function(crop) {
  return this.find({
    role: 'farmer',
    'farmerProfile.mainCrops': crop,
    isActive: true
  });
};

module.exports = mongoose.model('User', userSchema);
