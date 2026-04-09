const mongoose = require('mongoose');

const discussionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Description is required'],
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  category: {
    type: String,
    enum: [
      'general', 'crop-issues', 'pest-control', 'irrigation', 
      'soil-health', 'organic-farming', 'technology', 'market-prices',
      'government-schemes', 'livestock', 'sustainability', 'weather'
    ],
    required: [true, 'Category is required']
  },
  type: {
    type: String,
    enum: ['question', 'discussion', 'announcement', 'qa-session', 'webinar'],
    default: 'discussion'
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
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    lastSeen: {
      type: Date,
      default: Date.now
    }
  }],
  messages: [{
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    content: {
      type: String,
      required: true,
      maxlength: [2000, 'Message cannot exceed 2000 characters']
    },
    type: {
      type: String,
      enum: ['text', 'image', 'file', 'link', 'poll'],
      default: 'text'
    },
    attachments: [{
      filename: String,
      url: String,
      size: Number,
      mimeType: String
    }],
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message'
    },
    reactions: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      emoji: String,
      addedAt: {
        type: Date,
        default: Date.now
      }
    }],
    isEdited: {
      type: Boolean,
      default: false
    },
    editedAt: Date,
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: Date,
    readBy: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      readAt: {
        type: Date,
        default: Date.now
      }
    }]
  }],
  status: {
    type: String,
    enum: ['active', 'closed', 'archived', 'pinned'],
    default: 'active'
  },
  visibility: {
    type: String,
    enum: ['public', 'farmers', 'experts', 'admin'],
    default: 'public'
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  isLocked: {
    type: Boolean,
    default: false
  },
  lockedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  lockedAt: Date,
  lockReason: String,
  assignedExpert: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolved: {
    type: Boolean,
    default: false
  },
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolvedAt: Date,
  resolution: String,
  upvotes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    upvotedAt: {
      type: Date,
      default: Date.now
    }
  }],
  downvotes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    downvotedAt: {
      type: Date,
      default: Date.now
    }
  }],
  views: {
    type: Number,
    default: 0
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  scheduledFor: Date, // For scheduled Q&A sessions or webinars
  duration: Number, // Duration in minutes for scheduled events
  maxParticipants: Number,
  isPrivate: {
    type: Boolean,
    default: false
  },
  inviteCode: String,
  relatedResources: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Resource'
  }],
  seo: {
    slug: {
      type: String,
      unique: true,
      required: true
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better performance
discussionSchema.index({ title: 'text', description: 'text' });
discussionSchema.index({ category: 1 });
discussionSchema.index({ author: 1 });
discussionSchema.index({ status: 1 });
discussionSchema.index({ visibility: 1 });
discussionSchema.index({ tags: 1 });
discussionSchema.index({ isPinned: -1, lastActivity: -1 });
discussionSchema.index({ 'messages.sender': 1 });
discussionSchema.index({ participants: 1 });
discussionSchema.index({ assignedExpert: 1 });
discussionSchema.index({ resolved: 1 });
discussionSchema.index({ scheduledFor: 1 });
discussionSchema.index({ 'seo.slug': 1 });

// Virtual for message count
discussionSchema.virtual('messageCount').get(function() {
  return this.messages.filter(msg => !msg.isDeleted).length;
});

// Virtual for participant count
discussionSchema.virtual('participantCount').get(function() {
  return this.participants.length;
});

// Virtual for upvote count
discussionSchema.virtual('upvoteCount').get(function() {
  return this.upvotes.length;
});

// Virtual for downvote count
discussionSchema.virtual('downvoteCount').get(function() {
  return this.downvotes.length;
});

// Virtual for vote score
discussionSchema.virtual('voteScore').get(function() {
  return this.upvotes.length - this.downvotes.length;
});

// Pre-save middleware to generate slug
discussionSchema.pre('save', function(next) {
  if (this.isModified('title') || this.isNew) {
    this.seo.slug = this.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') + '-' + Date.now();
  }
  next();
});

// Pre-save middleware to update lastActivity
discussionSchema.pre('save', function(next) {
  if (this.isModified('messages')) {
    this.lastActivity = new Date();
  }
  next();
});

// Static method to get active discussions
discussionSchema.statics.getActive = function(limit = 20) {
  return this.find({
    status: 'active',
    visibility: 'public'
  })
  .populate('author', 'name username profile.avatar')
  .populate('assignedExpert', 'name username profile.avatar')
  .sort({ isPinned: -1, lastActivity: -1 })
  .limit(limit);
};

// Static method to get discussions by category
discussionSchema.statics.getByCategory = function(category, limit = 20) {
  return this.find({
    category: category,
    status: 'active',
    visibility: 'public'
  })
  .populate('author', 'name username profile.avatar')
  .sort({ isPinned: -1, lastActivity: -1 })
  .limit(limit);
};

// Static method to search discussions
discussionSchema.statics.search = function(query, filters = {}) {
  const searchQuery = {
    status: 'active',
    visibility: 'public',
    ...filters
  };
  
  if (query) {
    searchQuery.$text = { $search: query };
  }
  
  return this.find(searchQuery)
    .populate('author', 'name username profile.avatar')
    .populate('assignedExpert', 'name username profile.avatar')
    .sort({ score: { $meta: 'textScore' }, lastActivity: -1 });
};

// Static method to get scheduled discussions
discussionSchema.statics.getScheduled = function() {
  return this.find({
    scheduledFor: { $gte: new Date() },
    status: 'active'
  })
  .populate('author', 'name username profile.avatar')
  .populate('assignedExpert', 'name username profile.avatar')
  .sort({ scheduledFor: 1 });
};

// Instance method to add participant
discussionSchema.methods.addParticipant = function(userId) {
  if (!this.participants.some(p => p.user.toString() === userId.toString())) {
    this.participants.push({ user: userId });
    return this.save();
  }
  return Promise.resolve(this);
};

// Instance method to remove participant
discussionSchema.methods.removeParticipant = function(userId) {
  this.participants = this.participants.filter(p => p.user.toString() !== userId.toString());
  return this.save();
};

// Instance method to add message
discussionSchema.methods.addMessage = function(messageData) {
  this.messages.push(messageData);
  this.lastActivity = new Date();
  return this.save();
};

// Instance method to upvote
discussionSchema.methods.upvote = function(userId) {
  // Remove downvote if exists
  this.downvotes = this.downvotes.filter(v => v.user.toString() !== userId.toString());
  
  // Add upvote if not already exists
  if (!this.upvotes.some(v => v.user.toString() === userId.toString())) {
    this.upvotes.push({ user: userId });
  }
  
  return this.save();
};

// Instance method to downvote
discussionSchema.methods.downvote = function(userId) {
  // Remove upvote if exists
  this.upvotes = this.upvotes.filter(v => v.user.toString() !== userId.toString());
  
  // Add downvote if not already exists
  if (!this.downvotes.some(v => v.user.toString() === userId.toString())) {
    this.downvotes.push({ user: userId });
  }
  
  return this.save();
};

// Instance method to increment views
discussionSchema.methods.incrementViews = function() {
  this.views += 1;
  return this.save();
};

module.exports = mongoose.model('Discussion', discussionSchema);
