const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Resource = require('../models/Resource');
const Discussion = require('../models/Discussion');
const Marketplace = require('../models/Marketplace');
const { protect, authorize } = require('../middleware/auth');
const router = express.Router();

// All admin routes require authentication and admin role
router.use(protect);
router.use(authorize('admin'));

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard statistics
// @access  Private (Admin)
router.get('/dashboard', async (req, res) => {
  try {
    // Get user statistics
    const userStats = {
      total: await User.countDocuments(),
      farmers: await User.countDocuments({ role: 'farmer' }),
      experts: await User.countDocuments({ role: 'expert' }),
      public: await User.countDocuments({ role: 'public' }),
      admins: await User.countDocuments({ role: 'admin' }),
      active: await User.countDocuments({ isActive: true }),
      inactive: await User.countDocuments({ isActive: false })
    };

    // Get resource statistics
    const resourceStats = {
      total: await Resource.countDocuments(),
      approved: await Resource.countDocuments({ status: 'approved' }),
      pending: await Resource.countDocuments({ status: 'pending' }),
      rejected: await Resource.countDocuments({ status: 'rejected' }),
      draft: await Resource.countDocuments({ status: 'draft' })
    };

    // Get discussion statistics
    const discussionStats = {
      total: await Discussion.countDocuments(),
      active: await Discussion.countDocuments({ status: 'active' }),
      closed: await Discussion.countDocuments({ status: 'closed' }),
      resolved: await Discussion.countDocuments({ resolved: true })
    };

    // Get marketplace statistics
    const marketplaceStats = {
      total: await Marketplace.countDocuments(),
      active: await Marketplace.countDocuments({ status: 'active' }),
      sold: await Marketplace.countDocuments({ status: 'sold' }),
      expired: await Marketplace.countDocuments({ status: 'expired' })
    };

    // Get recent activity
    const recentActivity = {
      newUsers: await User.find().sort({ createdAt: -1 }).limit(5),
      pendingResources: await Resource.find({ status: 'pending' })
        .populate('author', 'name username')
        .sort({ createdAt: -1 })
        .limit(5),
      newDiscussions: await Discussion.find()
        .populate('author', 'name username')
        .sort({ createdAt: -1 })
        .limit(5)
    };

    res.json({
      success: true,
      data: {
        userStats,
        resourceStats,
        discussionStats,
        marketplaceStats,
        recentActivity
      }
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching dashboard data'
    });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users with filtering and pagination
// @access  Private (Admin)
router.get('/users', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      role, 
      status, 
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const filters = {};
    
    if (role) filters.role = role;
    if (status === 'active') filters.isActive = true;
    if (status === 'inactive') filters.isActive = false;

    if (search) {
      filters.$or = [
        { name: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const users = await User.find(filters)
      .select('-password')
      .sort(sortOptions)
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(filters);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Admin users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching users'
    });
  }
});

// @route   GET /api/admin/users/:id
// @desc    Get specific user details
// @access  Private (Admin)
router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get user's resources
    const resources = await Resource.find({ author: user._id })
      .select('title type status createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get user's discussions
    const discussions = await Discussion.find({ author: user._id })
      .select('title category status createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get user's marketplace listings
    const listings = await Marketplace.find({ seller: user._id })
      .select('title type status createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    res.json({
      success: true,
      data: {
        user,
        resources,
        discussions,
        listings
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user'
    });
  }
});

// @route   PUT /api/admin/users/:id/status
// @desc    Update user status (activate/deactivate)
// @access  Private (Admin)
router.put('/users/:id/status', [
  body('isActive')
    .isBoolean()
    .withMessage('isActive must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { isActive } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: { user }
    });
  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user status'
    });
  }
});

// @route   PUT /api/admin/users/:id/role
// @desc    Update user role
// @access  Private (Admin)
router.put('/users/:id/role', [
  body('role')
    .isIn(['farmer', 'expert', 'public', 'admin'])
    .withMessage('Invalid role')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { role } = req.body;

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User role updated successfully',
      data: { user }
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user role'
    });
  }
});

// @route   GET /api/admin/resources
// @desc    Get all resources with filtering
// @access  Private (Admin)
router.get('/resources', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      type, 
      category,
      author,
      search 
    } = req.query;

    const filters = {};
    
    if (status) filters.status = status;
    if (type) filters.type = type;
    if (category) filters.category = category;
    if (author) filters.author = author;

    if (search) {
      filters.$text = { $search: search };
    }

    let query = Resource.find(filters);

    const resources = await query
      .populate('author', 'name username email')
      .populate('approvedBy', 'name username')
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
    console.error('Admin resources error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching resources'
    });
  }
});

// @route   PUT /api/admin/resources/:id/approve
// @desc    Approve a resource
// @access  Private (Admin)
router.put('/resources/:id/approve', async (req, res) => {
  try {
    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      {
        status: 'approved',
        approvedBy: req.user._id,
        approvedAt: new Date(),
        publishedAt: new Date()
      },
      { new: true }
    ).populate('author', 'name username email')
     .populate('approvedBy', 'name username');

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      message: 'Resource approved successfully',
      data: { resource }
    });
  } catch (error) {
    console.error('Approve resource error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error approving resource'
    });
  }
});

// @route   PUT /api/admin/resources/:id/reject
// @desc    Reject a resource
// @access  Private (Admin)
router.put('/resources/:id/reject', [
  body('rejectionReason')
    .trim()
    .notEmpty()
    .withMessage('Rejection reason is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { rejectionReason } = req.body;

    const resource = await Resource.findByIdAndUpdate(
      req.params.id,
      {
        status: 'rejected',
        rejectionReason
      },
      { new: true }
    ).populate('author', 'name username email');

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    res.json({
      success: true,
      message: 'Resource rejected successfully',
      data: { resource }
    });
  } catch (error) {
    console.error('Reject resource error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error rejecting resource'
    });
  }
});

// @route   GET /api/admin/discussions
// @desc    Get all discussions with filtering
// @access  Private (Admin)
router.get('/discussions', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      category, 
      author,
      search 
    } = req.query;

    const filters = {};
    
    if (status) filters.status = status;
    if (category) filters.category = category;
    if (author) filters.author = author;

    if (search) {
      filters.$text = { $search: search };
    }

    const discussions = await Discussion.find(filters)
      .populate('author', 'name username email')
      .populate('assignedExpert', 'name username email')
      .sort({ createdAt: -1 })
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
    console.error('Admin discussions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching discussions'
    });
  }
});

// @route   PUT /api/admin/discussions/:id/close
// @desc    Close a discussion
// @access  Private (Admin)
router.put('/discussions/:id/close', [
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason cannot exceed 500 characters')
], async (req, res) => {
  try {
    const { reason } = req.body;

    const discussion = await Discussion.findByIdAndUpdate(
      req.params.id,
      {
        status: 'closed',
        isLocked: true,
        lockedBy: req.user._id,
        lockedAt: new Date(),
        lockReason: reason || 'Closed by admin'
      },
      { new: true }
    ).populate('author', 'name username')
     .populate('lockedBy', 'name username');

    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    res.json({
      success: true,
      message: 'Discussion closed successfully',
      data: { discussion }
    });
  } catch (error) {
    console.error('Close discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error closing discussion'
    });
  }
});

// @route   PUT /api/admin/experts/:id/verify
// @desc    Verify expert profile
// @access  Private (Admin)
router.put('/experts/:id/verify', [
  body('verified')
    .isBoolean()
    .withMessage('Verified must be a boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { verified } = req.body;

    const expert = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'expert' },
      { 'expertProfile.verified': verified },
      { new: true }
    ).select('-password');

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    res.json({
      success: true,
      message: `Expert ${verified ? 'verified' : 'unverified'} successfully`,
      data: { expert }
    });
  } catch (error) {
    console.error('Verify expert error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating expert verification'
    });
  }
});

// @route   GET /api/admin/marketplace
// @desc    Get all marketplace listings
// @access  Private (Admin)
router.get('/marketplace', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      status, 
      type, 
      category,
      seller,
      search 
    } = req.query;

    const filters = {};
    
    if (status) filters.status = status;
    if (type) filters.type = type;
    if (category) filters.category = category;
    if (seller) filters.seller = seller;

    if (search) {
      filters.$text = { $search: search };
    }

    const listings = await Marketplace.find(filters)
      .populate('seller', 'name username email')
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Marketplace.countDocuments(filters);

    res.json({
      success: true,
      data: {
        listings,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Admin marketplace error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching marketplace listings'
    });
  }
});

// @route   PUT /api/admin/marketplace/:id/suspend
// @desc    Suspend marketplace listing
// @access  Private (Admin)
router.put('/marketplace/:id/suspend', [
  body('reason')
    .trim()
    .notEmpty()
    .withMessage('Suspension reason is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation errors',
        errors: errors.array()
      });
    }

    const { reason } = req.body;

    const listing = await Marketplace.findByIdAndUpdate(
      req.params.id,
      { status: 'suspended' },
      { new: true }
    ).populate('seller', 'name username email');

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found'
      });
    }

    res.json({
      success: true,
      message: 'Listing suspended successfully',
      data: { listing }
    });
  } catch (error) {
    console.error('Suspend listing error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error suspending listing'
    });
  }
});

// @route   GET /api/admin/analytics
// @desc    Get platform analytics
// @access  Private (Admin)
router.get('/analytics', async (req, res) => {
  try {
    const { period = '30' } = req.query;
    const days = parseInt(period);
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // User registration trends
    const userRegistration = await User.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Resource creation trends
    const resourceCreation = await Resource.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Discussion activity trends
    const discussionActivity = await Discussion.aggregate([
      { $match: { createdAt: { $gte: startDate } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Content by category
    const contentByCategory = await Resource.aggregate([
      { $match: { status: 'approved' } },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } }
    ]);

    // User role distribution
    const userRoleDistribution = await User.aggregate([
      { $match: { isActive: true } },
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        userRegistration,
        resourceCreation,
        discussionActivity,
        contentByCategory,
        userRoleDistribution
      }
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching analytics'
    });
  }
});

module.exports = router;
