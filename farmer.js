const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Resource = require('../models/Resource');
const Discussion = require('../models/Discussion');
const Marketplace = require('../models/Marketplace');
const { protect, authorize } = require('../middleware/auth');
const router = express.Router();

// All farmer routes require authentication and farmer role
router.use(protect);
router.use(authorize('farmer', 'admin'));

// @route   GET /api/farmer/dashboard
// @desc    Get farmer dashboard data
// @access  Private (Farmer/Admin)
router.get('/dashboard', async (req, res) => {
  try {
    const userId = req.user.role === 'admin' && req.query.userId ? 
      req.query.userId : req.user._id;

    const farmer = await User.findById(userId);
    
    if (!farmer || (farmer.role !== 'farmer' && req.user.role !== 'admin')) {
      return res.status(404).json({
        success: false,
        message: 'Farmer not found'
      });
    }

    // Get farmer's resources
    const resources = await Resource.find({ author: userId })
      .select('title type status metrics views createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get farmer's discussions
    const discussions = await Discussion.find({ author: userId })
      .select('title category status views createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get farmer's marketplace listings
    const listings = await Marketplace.find({ seller: userId })
      .select('title type price status views createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get statistics
    const stats = {
      totalResources: await Resource.countDocuments({ author: userId }),
      totalDiscussions: await Discussion.countDocuments({ author: userId }),
      totalListings: await Marketplace.countDocuments({ seller: userId }),
      totalViews: resources.reduce((sum, r) => sum + (r.views || 0), 0) +
                  discussions.reduce((sum, d) => sum + (d.views || 0), 0) +
                  listings.reduce((sum, l) => sum + (l.views || 0), 0)
    };

    res.json({
      success: true,
      data: {
        farmer: farmer.getPublicProfile(),
        resources,
        discussions,
        listings,
        stats
      }
    });
  } catch (error) {
    console.error('Farmer dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching dashboard data'
    });
  }
});

// @route   GET /api/farmer/resources
// @desc    Get resources for farmers
// @access  Private (Farmer/Admin)
router.get('/resources', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      type, 
      crop, 
      region,
      search 
    } = req.query;

    const filters = {
      status: 'approved',
      publishedAt: { $lte: new Date() },
      $or: [
        { visibility: 'public' },
        { visibility: 'farmers' }
      ]
    };

    if (category) filters.category = category;
    if (type) filters.type = type;
    if (crop) filters.crop = crop;
    if (region) filters.region = region;

    let query = Resource.find(filters);

    if (search) {
      query = Resource.search(search, filters);
    }

    const resources = await query
      .populate('author', 'name username profile.avatar')
      .sort({ featured: -1, priority: -1, publishedAt: -1 })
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
    console.error('Farmer resources error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching resources'
    });
  }
});

// @route   POST /api/farmer/resources
// @desc    Create a new resource
// @access  Private (Farmer)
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
    .isIn(['article', 'guide', 'tutorial', 'technique'])
    .withMessage('Type must be article, guide, tutorial, or technique'),
  body('category')
    .isIn([
      'crop-management', 'soil-health', 'irrigation', 'pest-control', 
      'organic-farming', 'technology', 'finance', 'policy', 'market',
      'livestock', 'sustainability', 'climate-change'
    ])
    .withMessage('Invalid category'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array'),
  body('crop')
    .optional()
    .isArray()
    .withMessage('Crop must be an array'),
  body('region')
    .optional()
    .isArray()
    .withMessage('Region must be an array')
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
      visibility: 'farmers'
    };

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

// @route   GET /api/farmer/discussions
// @desc    Get discussions relevant to farmers
// @access  Private (Farmer/Admin)
router.get('/discussions', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      search 
    } = req.query;

    const filters = {
      status: 'active',
      $or: [
        { visibility: 'public' },
        { visibility: 'farmers' }
      ]
    };

    if (category) filters.category = category;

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
    console.error('Farmer discussions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching discussions'
    });
  }
});

// @route   POST /api/farmer/discussions
// @desc    Create a new discussion
// @access  Private (Farmer)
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
    .isIn(['question', 'discussion', 'announcement'])
    .withMessage('Type must be question, discussion, or announcement'),
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array')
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
      visibility: 'farmers'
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

// @route   GET /api/farmer/marketplace
// @desc    Get marketplace listings for farmers
// @access  Private (Farmer/Admin)
router.get('/marketplace', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      category, 
      type, 
      city, 
      state,
      minPrice,
      maxPrice,
      search 
    } = req.query;

    const filters = {
      status: 'active',
      expiresAt: { $gt: new Date() }
    };

    if (category) filters.category = category;
    if (type) filters.type = type;
    if (city) filters['location.city'] = city;
    if (state) filters['location.state'] = state;
    if (minPrice || maxPrice) {
      filters['price.amount'] = {};
      if (minPrice) filters['price.amount'].$gte = parseFloat(minPrice);
      if (maxPrice) filters['price.amount'].$lte = parseFloat(maxPrice);
    }

    let query = Marketplace.find(filters);

    if (search) {
      query = Marketplace.search(search, filters);
    }

    const listings = await query
      .populate('seller', 'name username profile.avatar profile.phone')
      .sort({ featured: -1, priority: -1, createdAt: -1 })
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
    console.error('Farmer marketplace error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching marketplace listings'
    });
  }
});

// @route   POST /api/farmer/marketplace
// @desc    Create a new marketplace listing
// @access  Private (Farmer)
router.post('/marketplace', [
  body('title')
    .trim()
    .isLength({ min: 5, max: 200 })
    .withMessage('Title must be between 5 and 200 characters'),
  body('description')
    .trim()
    .isLength({ min: 10, max: 2000 })
    .withMessage('Description must be between 10 and 2000 characters'),
  body('type')
    .isIn(['product', 'service', 'equipment', 'land'])
    .withMessage('Type must be product, service, equipment, or land'),
  body('category')
    .isIn([
      'seeds', 'fertilizers', 'pesticides', 'machinery', 'tools', 
      'crops', 'livestock', 'dairy', 'poultry', 'fishery', 
      'consulting', 'training', 'land-lease', 'farm-equipment',
      'organic-products', 'processed-foods', 'handicrafts'
    ])
    .withMessage('Invalid category'),
  body('price.amount')
    .isNumeric()
    .withMessage('Price amount must be a number'),
  body('quantity.available')
    .isNumeric()
    .withMessage('Available quantity must be a number'),
  body('location.address')
    .trim()
    .notEmpty()
    .withMessage('Address is required'),
  body('location.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('location.state')
    .trim()
    .notEmpty()
    .withMessage('State is required')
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

    const listingData = {
      ...req.body,
      seller: req.user._id
    };

    const listing = new Marketplace(listingData);
    await listing.save();

    const populatedListing = await Marketplace.findById(listing._id)
      .populate('seller', 'name username profile.avatar profile.phone');

    res.status(201).json({
      success: true,
      message: 'Marketplace listing created successfully',
      data: { listing: populatedListing }
    });
  } catch (error) {
    console.error('Create marketplace listing error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error creating marketplace listing'
    });
  }
});

// @route   GET /api/farmer/schemes
// @desc    Get government schemes and subsidies
// @access  Private (Farmer/Admin)
router.get('/schemes', async (req, res) => {
  try {
    const { category, state } = req.query;

    const filters = {
      type: 'scheme',
      status: 'approved',
      publishedAt: { $lte: new Date() }
    };

    if (category) filters.category = category;
    if (state) filters.region = state;

    const schemes = await Resource.find(filters)
      .populate('author', 'name username profile.avatar')
      .sort({ featured: -1, priority: -1, publishedAt: -1 })
      .limit(20);

    res.json({
      success: true,
      data: { schemes }
    });
  } catch (error) {
    console.error('Farmer schemes error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching schemes'
    });
  }
});

module.exports = router;
