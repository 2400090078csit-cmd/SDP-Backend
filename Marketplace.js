const mongoose = require('mongoose');

const marketplaceSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  type: {
    type: String,
    enum: ['product', 'service', 'equipment', 'land', 'job', 'partnership', 'investment'],
    required: [true, 'Type is required']
  },
  category: {
    type: String,
    enum: [
      'seeds', 'fertilizers', 'pesticides', 'machinery', 'tools', 
      'crops', 'livestock', 'dairy', 'poultry', 'fishery', 
      'consulting', 'training', 'land-lease', 'farm-equipment',
      'organic-products', 'processed-foods', 'handicrafts'
    ],
    required: [true, 'Category is required']
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Seller is required']
  },
  price: {
    amount: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative']
    },
    currency: {
      type: String,
      default: 'INR',
      enum: ['INR', 'USD', 'EUR', 'GBP']
    },
    unit: {
      type: String,
      enum: ['kg', 'ton', 'piece', 'liter', 'acre', 'hectare', 'day', 'month', 'hour', 'fixed'],
      default: 'fixed'
    },
    negotiable: {
      type: Boolean,
      default: false
    }
  },
  quantity: {
    available: {
      type: Number,
      required: [true, 'Available quantity is required'],
      min: [0, 'Quantity cannot be negative']
    },
    unit: {
      type: String,
      enum: ['kg', 'ton', 'piece', 'liter', 'acre', 'hectare'],
      required: true
    },
    minimumOrder: {
      type: Number,
      min: 0
    }
  },
  location: {
    address: {
      type: String,
      required: [true, 'Address is required']
    },
    city: {
      type: String,
      required: [true, 'City is required']
    },
    state: {
      type: String,
      required: [true, 'State is required']
    },
    country: {
      type: String,
      default: 'India'
    },
    coordinates: {
      lat: Number,
      lng: Number
    },
    deliveryRadius: {
      type: Number,
      default: 50 // in km
    }
  },
  images: [{
    url: String,
    filename: String,
    size: Number,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  videos: [{
    url: String,
    filename: String,
    duration: Number,
    thumbnail: String
  }],
  specifications: [{
    name: String,
    value: String,
    unit: String
  }],
  quality: {
    grade: {
      type: String,
      enum: ['A', 'B', 'C', 'D', 'premium', 'standard', 'economy']
    },
    certified: {
      type: Boolean,
      default: false
    },
    certifications: [String],
    organic: {
      type: Boolean,
      default: false
    },
    gmo: {
      type: Boolean,
      default: false
    }
  },
  availability: {
    startDate: {
      type: Date,
      default: Date.now
    },
    endDate: Date,
    seasonal: {
      type: Boolean,
      default: false
    },
    harvestTime: String
  },
  shipping: {
    available: {
      type: Boolean,
      default: false
    },
    cost: {
      type: Number,
      default: 0
    },
    method: [{
      type: String,
      enum: ['pickup', 'delivery', 'courier', 'transport']
    }],
    estimatedDays: Number
  },
  payment: {
    methods: [{
      type: String,
      enum: ['cash', 'bank-transfer', 'upi', 'credit-card', 'debit-card', 'cheque']
    }],
    terms: String,
    advanceRequired: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    }
  },
  status: {
    type: String,
    enum: ['active', 'sold', 'expired', 'suspended', 'draft'],
    default: 'active'
  },
  featured: {
    type: Boolean,
    default: false
  },
  priority: {
    type: Number,
    default: 0,
    min: 0,
    max: 10
  },
  views: {
    type: Number,
    default: 0
  },
  contacts: {
    phone: String,
    email: String,
    whatsapp: String,
    preferred: {
      type: String,
      enum: ['phone', 'email', 'whatsapp', 'message'],
      default: 'message'
    }
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  reviews: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: true
    },
    comment: {
      type: String,
      maxlength: 500
    },
    verified: {
      type: Boolean,
      default: false
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  metrics: {
    inquiries: {
      type: Number,
      default: 0
    },
    views: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    }
  },
  seo: {
    slug: {
      type: String,
      unique: true,
      required: true
    },
    metaTitle: String,
    metaDescription: String
  },
  expiresAt: Date
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
marketplaceSchema.index({ title: 'text', description: 'text' });
marketplaceSchema.index({ type: 1 });
marketplaceSchema.index({ category: 1 });
marketplaceSchema.index({ seller: 1 });
marketplaceSchema.index({ status: 1 });
marketplaceSchema.index({ 'location.city': 1 });
marketplaceSchema.index({ 'location.state': 1 });
marketplaceSchema.index({ tags: 1 });
marketplaceSchema.index({ featured: 1, priority: -1 });
marketplaceSchema.index({ 'price.amount': 1 });
marketplaceSchema.index({ createdAt: -1 });
marketplaceSchema.index({ expiresAt: 1 });
marketplaceSchema.index({ 'seo.slug': 1 });

// Virtual for average rating
marketplaceSchema.virtual('averageRating').get(function() {
  if (this.reviews.length === 0) return 0;
  const total = this.reviews.reduce((sum, review) => sum + review.rating, 0);
  return (total / this.reviews.length).toFixed(1);
});

// Virtual for total reviews
marketplaceSchema.virtual('totalReviews').get(function() {
  return this.reviews.length;
});

// Virtual for isAvailable
marketplaceSchema.virtual('isAvailable').get(function() {
  return this.status === 'active' && 
         (!this.expiresAt || this.expiresAt > new Date()) &&
         this.quantity.available > 0;
});

// Virtual for primary image
marketplaceSchema.virtual('primaryImage').get(function() {
  const primary = this.images.find(img => img.isPrimary);
  return primary ? primary.url : (this.images[0] ? this.images[0].url : null);
});

// Pre-save middleware to generate slug
marketplaceSchema.pre('save', function(next) {
  if (this.isModified('title') || this.isNew) {
    this.seo.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') + '-' + Date.now();
  }
  
  // Set expiry date if not set (30 days from creation)
  if (this.isNew && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  }
  
  next();
});

// Static method to get featured listings
marketplaceSchema.statics.getFeatured = function(limit = 10) {
  return this.find({
    status: 'active',
    featured: true,
    expiresAt: { $gt: new Date() }
  })
  .populate('seller', 'name username profile.avatar profile.phone')
  .sort({ priority: -1, createdAt: -1 })
  .limit(limit);
};

// Static method to search marketplace
marketplaceSchema.statics.search = function(query, filters = {}) {
  const searchQuery = {
    status: 'active',
    expiresAt: { $gt: new Date() },
    ...filters
  };
  
  if (query) {
    searchQuery.$text = { $search: query };
  }
  
  return this.find(searchQuery)
    .populate('seller', 'name username profile.avatar profile.phone')
    .sort({ score: { $meta: 'textScore' }, featured: -1, priority: -1, createdAt: -1 });
};

// Static method to get listings by location
marketplaceSchema.statics.getByLocation = function(city, state, limit = 20) {
  return this.find({
    'location.city': city,
    'location.state': state,
    status: 'active',
    expiresAt: { $gt: new Date() }
  })
  .populate('seller', 'name username profile.avatar profile.phone')
  .sort({ featured: -1, priority: -1, createdAt: -1 })
  .limit(limit);
};

// Static method to get listings by category
marketplaceSchema.statics.getByCategory = function(category, limit = 20) {
  return this.find({
    category: category,
    status: 'active',
    expiresAt: { $gt: new Date() }
  })
  .populate('seller', 'name username profile.avatar profile.phone')
  .sort({ featured: -1, priority: -1, createdAt: -1 })
  .limit(limit);
};

// Instance method to add review
marketplaceSchema.methods.addReview = function(reviewData) {
  this.reviews.push(reviewData);
  return this.save();
};

// Instance method to update quantity
marketplaceSchema.methods.updateQuantity = function(quantityChange) {
  this.quantity.available += quantityChange;
  if (this.quantity.available <= 0) {
    this.status = 'sold';
  }
  return this.save();
};

// Instance method to increment views
marketplaceSchema.methods.incrementViews = function() {
  this.views += 1;
  this.metrics.views += 1;
  return this.save();
};

// Instance method to increment inquiries
marketplaceSchema.methods.incrementInquiries = function() {
  this.metrics.inquiries += 1;
  return this.save();
};

module.exports = mongoose.model('Marketplace', marketplaceSchema);
