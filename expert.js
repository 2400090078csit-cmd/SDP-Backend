const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Resource = require('../models/Resource');
const Discussion = require('../models/Discussion');
const { protect, authorize, expertVerified } = require('../middleware/auth');
const router = express.Router();

// All expert routes require authentication and expert role
router.use(protect);
router.use(authorize('expert', 'admin'));

// @route   GET /api/expert/dashboard
// @desc    Get expert dashboard data
// @access  Private (Expert/Admin)
router.get('/dashboard', async (req, res) => {
  try {
    const userId = req.user.role === 'admin' && req.query.userId ? 
      req.query.userId : req.user._id;

    const expert = await User.findById(userId);
    
    if (!expert || (expert.role !== 'expert' && req.user.role !== 'admin')) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Get expert's resources
    const resources = await Resource.find({ author: userId })
      .select('title type status metrics views createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get discussions where expert is assigned
    const assignedDiscussions = await Discussion.find({ assignedExpert: userId })
      .select('title category status views createdAt')
      .sort({ lastActivity: -1 })
      .limit(5);

    // Get expert's discussions
    const myDiscussions = await Discussion.find({ author: userId })
      .select('title category status views createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get statistics
    const stats = {
      totalResources: await Resource.countDocuments({ author: userId }),
      totalAssignedDiscussions: await Discussion.countDocuments({ assignedExpert: userId }),
      totalMyDiscussions: await Discussion.countDocuments({ author: userId }),
      totalConsultations: expert.expertProfile.totalConsultations || 0,
      averageRating: expert.expertProfile.rating || 0,
      totalViews: resources.reduce((sum, r) => sum + (r.views || 0), 0)
    };

    res.json({
      success: true,
      data: {
        expert: expert.getPublicProfile(),
        resources,
        assignedDiscussions,
        myDiscussions,
        stats
      }
    });
  } catch (error) {
    console.error('Expert dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching dashboard data'
    });
  }
});

// @route   GET /api/expert/profile
// @desc    Get expert profile details
// @access  Private (Expert/Admin)
router.get('/profile', async (req, res) => {
  try {
    const userId = req.user.role === 'admin' && req.query.userId ? 
      req.query.userId : req.user._id;

    const expert = await User.findById(userId);
    
    if (!expert || (expert.role !== 'expert' && req.user.role !== 'admin')) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    res.json({
      success: true,
      data: {
        expert: expert.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Expert profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching expert profile'
    });
  }
});

// @route   PUT /api/expert/profile
// @desc    Update expert profile
// @access  Private (Expert)
router.put('/profile', [
  body('specialization')
    .optional()
    .isArray()
    .withMessage('Specialization must be an array'),
  body('qualifications')
    .optional()
    .isArray()
    .withMessage('Qualifications must be an array'),
  body('experience')
    .optional()
    .isNumeric()
    .withMessage('Experience must be a number'),
  body('institution')
    .optional()
    .trim()
    .isLength({ max: 200 })
    .withMessage('Institution name cannot exceed 200 characters')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { specialization, qualifications, experience, institution } = req.body;

    // Find and update expert
    const expert = await User.findById(req.user._id);

    if (!expert || expert.role !== 'expert') {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Update expert profile fields
    if (specialization) expert.expertProfile.specialization = specialization;
    if (qualifications) expert.expertProfile.qualifications = qualifications;
    if (experience !== undefined) expert.expertProfile.experience = experience;
    if (institution !== undefined) expert.expertProfile.institution = institution;

    await expert.save();

    res.json({
      success: true,
      message: 'Expert profile updated successfully',
      data: {
        expert: expert.getPublicProfile()
      }
    });
  } catch (error) {
    console.error('Expert profile update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating expert profile'
    });
  }
});

// @route   GET /api/expert/resources
// @desc    Get expert resources
// @access  Private (Expert/Admin)
router.get('/resources', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      type, 
      status,
      search 
    } = req.query;

    const filters = { author: req.user._id };
    
    if (category) filters.category = category;
    if (type) filters.type = type;
    if (status) filters.status = status;

    let query = Resource.find(filters);

    if (search) {
      query = Resource.search(search, filters);
    }

    const resources = await query
      .populate('author', 'name username profile.avatar')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Resource.countDocuments(filters);

    res.json({
      success: true,
      data: {
        resources,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Expert resources error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching resources'
    });
  }
});

// @route   POST /api/expert/resources
// @desc    Create a new resource
// @access  Private (Expert)
router.post('/resources', [
  body('title')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Title must be between 5 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('content')
    .trim()
    .isLength({ min: 50 })
    .withMessage('Content must be at least 50 characters'),
  body('type')
    .isIn(['article', 'video', 'guide', 'tutorial', 'research'])
    .withMessage('Type must be article, video, guide, tutorial, or research'),
  body('category')
    .isIn([
      'crop-management', 'soil-health', 'irrigation', 'pest-control', 
      'organic-farming', 'technology', 'finance', 'policy', 'market',
      'livestock', 'sustainability', 'climate-change'
    ])
    .withMessage('Invalid category'),
  body('targetAudience')
    .optional()
    .isArray()
    .withMessage('Target audience must be an array'),
  body('difficulty')
    .optional()
    .isIn(['beginner', 'intermediate', 'advanced'])
    .withMessage('Difficulty must be beginner, intermediate, or advanced')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const resourceData = {
      ...req.body,
      author: req.user._id,
      visibility: 'public'
    };

    // Auto-approve resources from verified experts
    if (req.user.expertProfile.verified) {
      resourceData.status = 'approved';
      resourceData.approvedBy = req.user._id;
      resourceData.approvedAt = new Date();
    }

    const resource = new Resource(resourceData);
    await resource.save();

    const populatedResource = await Resource.findById(resource._id)
      .populate('author', 'name username profile.avatar');

    res.status(201).json({
      success: true,
      message: 'Resource created successfully',
      data: { resource: populatedResource }
    });
  } catch (error) {
    console.error('Create resource error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating resource'
    });
  }
});

// @route   GET /api/expert/discussions
// @desc    Get discussions for experts
// @access  Private (Expert/Admin)
router.get('/discussions', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      status,
      assigned,
      search 
    } = req.query;

    const filters = {};
    
    if (category) filters.category = category;
    if (status) filters.status = status;
    
    if (assigned === 'true') {
      filters.assignedExpert = req.user._id;
    } else if (assigned === 'false') {
      filters.assignedExpert = { $exists: false };
    }

    let query = Discussion.find(filters);

    if (search) {
      query = Discussion.search(search, filters);
    }

    const discussions = await query
      .populate('author', 'name username profile.avatar')
      .populate('assignedExpert', 'name username profile.avatar')
      .sort({ isPinned: -1, lastActivity: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Discussion.countDocuments(filters);

    res.json({
      success: true,
      data: {
        discussions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Expert discussions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching discussions'
    });
  }
});

// @route   POST /api/expert/discussions
// @desc    Create a new discussion
// @access  Private (Expert)
router.post('/discussions', [
  body('title')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Title must be between 5 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage('Description must be between 10 and 1000 characters'),
  body('category')
    .isIn([
      'general', 'crop-issues', 'pest-control', 'irrigation', 
      'soil-health', 'organic-farming', 'technology', 'market-prices',
      'government-schemes', 'livestock', 'sustainability', 'weather'
    ])
    .withMessage('Invalid category'),
  body('type')
    .optional()
    .isIn(['question', 'discussion', 'announcement', 'qa-session', 'webinar'])
    .withMessage('Invalid discussion type'),
  body('scheduledFor')
    .optional()
    .isISO8601()
    .withMessage('Scheduled date must be a valid date'),
  body('duration')
    .optional()
    .isNumeric()
    .withMessage('Duration must be a number')
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const discussionData = {
      ...req.body,
      author: req.user._id,
      visibility: 'public'
    };

    const discussion = new Discussion(discussionData);
    await discussion.save();

    // Add author as participant
    await discussion.addParticipant(req.user._id);

    const populatedDiscussion = await Discussion.findById(discussion._id)
      .populate('author', 'name username profile.avatar')
      .populate('assignedExpert', 'name username profile.avatar');

    res.status(201).json({
      success: true,
      message: 'Discussion created successfully',
      data: { discussion: populatedDiscussion }
    });
  } catch (error) {
    console.error('Create discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating discussion'
    });
  }
});

// @route   PUT /api/expert/discussions/:id/assign
// @desc    Assign expert to discussion
// @access  Private (Expert/Admin)
router.put('/discussions/:id/assign', async (req, res) => {
  try {
    const discussion = await Discussion.findById(req.params.id);

    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Assign current expert to discussion
    discussion.assignedExpert = req.user._id;
    await discussion.save();

    const populatedDiscussion = await Discussion.findById(discussion._id)
      .populate('author', 'name username profile.avatar')
      .populate('assignedExpert', 'name username profile.avatar');

    res.json({
      success: true,
      message: 'Expert assigned to discussion successfully',
      data: { discussion: populatedDiscussion }
    });
  } catch (error) {
    console.error('Assign discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error assigning discussion'
    });
  }
});

// @route   GET /api/expert/consultations
// @desc    Get expert consultation history
// @access  Private (Expert/Admin)
router.get('/consultations', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    // Get discussions where expert provided answers
    const discussions = await Discussion.find({
      assignedExpert: req.user._id,
      'messages.sender': req.user._id
    })
    .populate('author', 'name username profile.avatar')
    .sort({ lastActivity: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

    const total = await Discussion.countDocuments({
      assignedExpert: req.user._id,
      'messages.sender': req.user._id
    });

    res.json({
      success: true,
      data: {
        consultations: discussions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Expert consultations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching consultations'
    });
  }
});

// @route   GET /api/expert/analytics
// @desc    Get expert analytics
// @access  Private (Expert/Admin)
router.get('/analytics', async (req, res) => {
  try {
    const expertId = req.user._id;

    // Get resource analytics
    const resourceStats = await Resource.aggregate([
      { $match: { author: expertId } },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalViews: { $sum: '$metrics.views' },
          totalLikes: { $sum: '$metrics.likes' }
        }
      }
    ]);

    // Get discussion analytics
    const discussionStats = await Discussion.aggregate([
      { $match: { assignedExpert: expertId } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalViews: { $sum: '$views' },
          avgMessages: { $avg: { $size: '$messages' } }
        }
      }
    ]);

    // Get monthly activity
    const monthlyActivity = await Resource.aggregate([
      { $match: { author: expertId, createdAt: { $gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) } } },
      {
        $group: {
          _id: { $month: '$createdAt' },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({
      success: true,
      data: {
        resourceStats,
        discussionStats,
        monthlyActivity
      }
    });
  } catch (error) {
    console.error('Expert analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching analytics'
    });
  }
});

module.exports = router;
