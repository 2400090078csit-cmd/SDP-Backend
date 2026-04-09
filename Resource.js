const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema({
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
  content: {
    type: String,
    required: [true, 'Content is required']
  },
  type: {
    type: String,
    enum: ['article', 'video', 'guide', 'tutorial', 'research', 'news', 'scheme', 'technique'],
    required: [true, 'Resource type is required']
  },
  category: {
    type: String,
    enum: [
      'crop-management', 'soil-health', 'irrigation', 'pest-control', 
      'organic-farming', 'technology', 'finance', 'policy', 'market',
      'livestock', 'sustainability', 'climate-change'
    ],
    required: [true, 'Category is required']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Author is required']
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  media: {
    thumbnail: String,
    images: [String],
    videos: [String],
    documents: [String],
    attachments: [{
      filename: String,
      url: String,
      size: Number,
      mimeType: String
    }]
  },
  visibility: {
    type: String,
    enum: ['public', 'farmers', 'experts', 'admin'],
    default: 'public'
  },
  status: {
    type: String,
    enum: ['draft', 'pending', 'approved', 'rejected', 'archived'],
    default: 'pending'
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: Date,
  rejectionReason: String,
  targetAudience: [{
    type: String,
    enum: ['beginner', 'intermediate', 'advanced', 'all']
  }],
  language: {
    type: String,
    default: 'en'
  },
  readingTime: {
    type: Number, // in minutes
    min: 0
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner'
  },
  season: {
    type: String,
    enum: ['spring', 'summer', 'monsoon', 'autumn', 'winter', 'all-season']
  },
  crop: [{
    type: String,
    trim: true
  }],
  region: [{
    type: String,
    trim: true
  }],
  metrics: {
    views: {
      type: Number,
      default: 0
    },
    likes: {
      type: Number,
      default: 0
    },
    shares: {
      type: Number,
      default: 0
    },
    downloads: {
      type: Number,
      default: 0
    },
    comments: {
      type: Number,
      default: 0
    }
  },
  seo: {
    metaTitle: String,
    metaDescription: String,
    keywords: [String],
    slug: {
      type: String,
      unique: true,
      required: true
    }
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
  publishedAt: Date,
  expiresAt: Date
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
resourceSchema.index({ title: 'text', description: 'text', content: 'text' });
resourceSchema.index({ type: 1 });
resourceSchema.index({ category: 1 });
resourceSchema.index({ author: 1 });
resourceSchema.index({ status: 1 });
resourceSchema.index({ visibility: 1 });
resourceSchema.index({ tags: 1 });
resourceSchema.index({ crop: 1 });
resourceSchema.index({ region: 1 });
resourceSchema.index({ 'metrics.views': -1 });
resourceSchema.index({ 'metrics.likes': -1 });
resourceSchema.index({ featured: 1, priority: -1 });
resourceSchema.index({ publishedAt: -1 });
resourceSchema.index({ 'seo.slug': 1 });

// Virtual for engagement rate
resourceSchema.virtual('engagementRate').get(function() {
  const totalViews = this.metrics.views || 1;
  const totalEngagement = (this.metrics.likes || 0) + (this.metrics.shares || 0) + (this.metrics.comments || 0);
  return ((totalEngagement / totalViews) * 100).toFixed(2);
});

// Virtual for isPublished
resourceSchema.virtual('isPublished').get(function() {
  return this.status === 'approved' && this.publishedAt && this.publishedAt <= new Date();
});

// Pre-save middleware to generate slug
resourceSchema.pre('save', function(next) {
  if (this.isModified('title') || this.isNew) {
    this.seo.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') + '-' + Date.now();
  }
  
  // Set publishedAt when status changes to approved
  if (this.isModified('status') && this.status === 'approved' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  
  next();
});

// Static method to get featured resources
resourceSchema.statics.getFeatured = function(limit = 10) {
  return this.find({
    status: 'approved',
    featured: true,
    publishedAt: { $lte: new Date() }
  })
  .populate('author', 'name username profile.avatar')
  .sort({ priority: -1, publishedAt: -1 })
  .limit(limit);
};

// Static method to get popular resources
resourceSchema.statics.getPopular = function(limit = 10) {
  return this.find({
    status: 'approved',
    publishedAt: { $lte: new Date() }
  })
  .populate('author', 'name username profile.avatar')
  .sort({ 'metrics.views': -1, 'metrics.likes': -1 })
  .limit(limit);
};

// Static method to search resources
resourceSchema.statics.search = function(query, filters = {}) {
  const searchQuery = {
    status: 'approved',
    publishedAt: { $lte: new Date() },
    ...filters
  };
  
  if (query) {
    searchQuery.$text = { $search: query };
  }
  
  return this.find(searchQuery)
    .populate('author', 'name username profile.avatar')
    .sort({ score: { $meta: 'textScore' }, publishedAt: -1 });
};

// Static method to get resources by category
resourceSchema.statics.getByCategory = function(category, limit = 20) {
  return this.find({
    category: category,
    status: 'approved',
    publishedAt: { $lte: new Date() }
  })
  .populate('author', 'name username profile.avatar')
  .sort({ publishedAt: -1 })
  .limit(limit);
};

// Instance method to increment views
resourceSchema.methods.incrementViews = function() {
  this.metrics.views += 1;
  return this.save();
};

// Instance method to add like
resourceSchema.methods.addLike = function() {
  this.metrics.likes += 1;
  return this.save();
};

// Instance method to add share
resourceSchema.methods.addShare = function() {
  this.metrics.shares += 1;
  return this.save();
};

// Instance method to add comment
resourceSchema.methods.addComment = function() {
  this.metrics.comments += 1;
  return this.save();
};

module.exports = mongoose.model('Resource', resourceSchema);
