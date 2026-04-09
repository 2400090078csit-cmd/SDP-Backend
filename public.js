const express = require('express');
const Resource = require('../models/Resource');
const Discussion = require('../models/Discussion');
const User = require('../models/User');
const { optionalAuth } = require('../middleware/auth');
const router = express.Router();

// Public routes - authentication optional

// @route   GET /api/public/home
// @desc    Get public homepage data
// @access  Public
router.get('/home', optionalAuth, async (req, res) => {
  try {
    // Get featured resources
    const featuredResources = await Resource.getFeatured(6);

    // Get popular discussions
    const popularDiscussions = await Discussion.getActive(6);

    // Get success stories (resources tagged as success-stories)
    const successStories = await Resource.find({
      tags: 'success-story',
      status: 'approved',
      publishedAt: { $lte: new Date() }
    })
    .populate('author', 'name username profile.avatar')
    .sort({ featured: -1, publishedAt: -1 })
    .limit(3);

    // Get statistics
    const stats = {
      totalFarmers: await User.countDocuments({ role: 'farmer', isActive: true }),
      totalExperts: await User.countDocuments({ role: 'expert', isActive: true }),
      totalResources: await Resource.countDocuments({ status: 'approved' }),
      totalDiscussions: await Discussion.countDocuments({ status: 'active' })
    };

    res.json({
      success: true,
      data: {
        featuredResources,
        popularDiscussions,
        successStories,
        stats
      }
    });
  } catch (error) {
    console.error('Public home error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching homepage data'
    });
  }
});

// @route   GET /api/public/resources
// @desc    Get public resources
// @access  Public
router.get('/resources', optionalAuth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 12, 
      category, 
      type, 
      tags,
      search,
      sort = 'latest'
    } = req.query;

    const filters = {
      status: 'approved',
      publishedAt: { $lte: new Date() },
      visibility: 'public'
    };

    if (category) filters.category = category;
    if (type) filters.type = type;
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      filters.tags = { $in: tagArray };
    }

    let query = Resource.find(filters);

    if (search) {
      query = Resource.search(search, filters);
    }

    // Sorting
    let sortOptions = {};
    switch (sort) {
      case 'popular':
        sortOptions = { 'metrics.views': -1, 'metrics.likes': -1 };
        break;
      case 'featured':
        sortOptions = { featured: -1, priority: -1, publishedAt: -1 };
        break;
      case 'latest':
      default:
        sortOptions = { publishedAt: -1 };
        break;
    }

    const resources = await query
      .populate('author', 'name username profile.avatar')
      .sort(sortOptions)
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
    console.error('Public resources error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching resources'
    });
  }
});

// @route   GET /api/public/resources/:id
// @desc    Get single resource
// @access  Public
router.get('/resources/:id', optionalAuth, async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.id)
      .populate('author', 'name username profile.avatar')
      .populate('approvedBy', 'name username');

    if (!resource) {
      return res.status(404).json({
        success: false,
        message: 'Resource not found'
      });
    }

    // Check if resource is published and public
    if (resource.status !== 'approved' || resource.visibility !== 'public') {
      return res.status(403).json({
        success: false,
        message: 'Resource not available'
      });
    }

    // Increment views
    await resource.incrementViews();

    res.json({
      success: true,
      data: { resource }
    });
  } catch (error) {
    console.error('Get resource error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching resource'
    });
  }
});

// @route   GET /api/public/discussions
// @desc    Get public discussions
// @access  Public
router.get('/discussions', optionalAuth, async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 12, 
      category, 
      type,
      tags,
      search,
      sort = 'latest'
    } = req.query;

    const filters = {
      status: 'active',
      visibility: 'public'
    };

    if (category) filters.category = category;
    if (type) filters.type = type;
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags];
      filters.tags = { $in: tagArray };
    }

    let query = Discussion.find(filters);

    if (search) {
      query = Discussion.search(search, filters);
    }

    // Sorting
    let sortOptions = {};
    switch (sort) {
      case 'popular':
        sortOptions = { views: -1, 'upvotes.length': -1 };
        break;
      case 'pinned':
        sortOptions = { isPinned: -1, lastActivity: -1 };
        break;
      case 'latest':
      default:
        sortOptions = { lastActivity: -1 };
        break;
    }

    const discussions = await query
      .populate('author', 'name username profile.avatar')
      .populate('assignedExpert', 'name username profile.avatar')
      .sort(sortOptions)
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
    console.error('Public discussions error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching discussions'
    });
  }
});

// @route   GET /api/public/discussions/:id
// @desc    Get single discussion
// @access  Public
router.get('/discussions/:id', optionalAuth, async (req, res) => {
  try {
    const discussion = await Discussion.findById(req.params.id)
      .populate('author', 'name username profile.avatar')
      .populate('assignedExpert', 'name username profile.avatar')
      .populate('messages.sender', 'name username profile.avatar')
      .populate('messages.replyTo', 'content sender');

    if (!discussion) {
      return res.status(404).json({
        success: false,
        message: 'Discussion not found'
      });
    }

    // Check if discussion is active and public
    if (discussion.status !== 'active' || discussion.visibility !== 'public') {
      return res.status(403).json({
        success: false,
        message: 'Discussion not available'
      });
    }

    // Increment views
    await discussion.incrementViews();

    // Add user to participants if authenticated
    if (req.user) {
      await discussion.addParticipant(req.user._id);
    }

    res.json({
      success: true,
      data: { discussion }
    });
  } catch (error) {
    console.error('Get discussion error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching discussion'
    });
  }
});

// @route   GET /api/public/experts
// @desc    Get list of verified experts
// @access  Public
router.get('/experts', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 12, 
      specialization,
      search 
    } = req.query;

    const filters = {
      role: 'expert',
      isActive: true,
      'expertProfile.verified': true
    };

    if (specialization) {
      filters['expertProfile.specialization'] = specialization;
    }

    let query = User.find(filters);

    if (search) {
      filters.$or = [
        { name: { $regex: search, $options: 'i' } },
        { username: { $regex: search, $options: 'i' } },
        { 'expertProfile.specialization': { $in: [new RegExp(search, 'i')] } }
      ];
      query = User.find(filters);
    }

    const experts = await query
      .select('name username profile.avatar profile.bio expertProfile')
      .sort({ 'expertProfile.rating': -1, 'expertProfile.totalConsultations': -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await User.countDocuments(filters);

    res.json({
      success: true,
      data: {
        experts,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Public experts error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching experts'
    });
  }
});

// @route   GET /api/public/experts/:id
// @desc    Get expert profile
// @access  Public
router.get('/experts/:id', async (req, res) => {
  try {
    const expert = await User.findOne({
      _id: req.params.id,
      role: 'expert',
      isActive: true,
      'expertProfile.verified': true
    })
    .select('name username profile.avatar profile.bio expertProfile createdAt');

    if (!expert) {
      return res.status(404).json({
        success: false,
        message: 'Expert not found'
      });
    }

    // Get expert's recent resources
    const recentResources = await Resource.find({
      author: expert._id,
      status: 'approved',
      publishedAt: { $lte: new Date() }
    })
    .select('title type category publishedAt metrics.views')
    .sort({ publishedAt: -1 })
    .limit(5);

    // Get expert's active discussions
    const activeDiscussions = await Discussion.find({
      $or: [
        { author: expert._id },
        { assignedExpert: expert._id }
      ],
      status: 'active'
    })
    .select('title category lastActivity views')
    .sort({ lastActivity: -1 })
    .limit(5);

    res.json({
      success: true,
      data: {
        expert,
        recentResources,
        activeDiscussions
      }
    });
  } catch (error) {
    console.error('Get expert error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching expert'
    });
  }
});

// @route   GET /api/public/campaigns
// @desc    Get awareness campaigns
// @access  Public
router.get('/campaigns', async (req, res) => {
  try {
    const campaigns = await Resource.find({
      tags: { $in: ['campaign', 'awareness'] },
      status: 'approved',
      publishedAt: { $lte: new Date() },
      visibility: 'public'
    })
    .populate('author', 'name username profile.avatar')
    .sort({ featured: -1, priority: -1, publishedAt: -1 })
    .limit(20);

    res.json({
      success: true,
      data: { campaigns }
    });
  } catch (error) {
    console.error('Public campaigns error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching campaigns'
    });
  }
});

// @route   GET /api/public/success-stories
// @desc    Get success stories
// @access  Public
router.get('/success-stories', async (req, res) => {
  try {
    const { page = 1, limit = 12 } = req.query;

    const stories = await Resource.find({
      tags: 'success-story',
      status: 'approved',
      publishedAt: { $lte: new Date() },
      visibility: 'public'
    })
    .populate('author', 'name username profile.avatar')
    .sort({ featured: -1, publishedAt: -1 })
    .limit(limit * 1)
    .skip((page - 1) * limit);

    const total = await Resource.countDocuments({
      tags: 'success-story',
      status: 'approved',
      publishedAt: { $lte: new Date() },
      visibility: 'public'
    });

    res.json({
      success: true,
      data: {
        stories,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Success stories error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching success stories'
    });
  }
});

// @route   GET /api/public/categories
// @desc    Get available categories
// @access  Public
router.get('/categories', async (req, res) => {
  try {
    const categories = {
      resources: [
        'crop-management', 'soil-health', 'irrigation', 'pest-control', 
        'organic-farming', 'technology', 'finance', 'policy', 'market',
        'livestock', 'sustainability', 'climate-change'
      ],
      discussions: [
        'general', 'crop-issues', 'pest-control', 'irrigation', 
        'soil-health', 'organic-farming', 'technology', 'market-prices',
        'government-schemes', 'livestock', 'sustainability', 'weather'
      ],
      marketplace: [
        'seeds', 'fertilizers', 'pesticides', 'machinery', 'tools', 
        'crops', 'livestock', 'dairy', 'poultry', 'fishery', 
        'consulting', 'training', 'land-lease', 'farm-equipment',
        'organic-products', 'processed-foods', 'handicrafts'
      ]
    };

    res.json({
      success: true,
      data: { categories }
    });
  } catch (error) {
    console.error('Categories error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching categories'
    });
  }
});

// @route   GET /api/public/search
// @desc    Global search across resources and discussions
// @access  Public
router.get('/search', optionalAuth, async (req, res) => {
  try {
    const { q: query, page = 1, limit = 10 } = req.query;

    if (!query) {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }

    // Search resources
    const resources = await Resource.search(query, {
      status: 'approved',
      publishedAt: { $lte: new Date() },
      visibility: 'public'
    })
    .populate('author', 'name username profile.avatar')
    .limit(limit * 1)
    .skip((page - 1) * limit);

    // Search discussions
    const discussions = await Discussion.search(query, {
      status: 'active',
      visibility: 'public'
    })
    .populate('author', 'name username profile.avatar')
    .populate('assignedExpert', 'name username profile.avatar')
    .limit(limit * 1)
    .skip((page - 1) * limit);

    res.json({
      success: true,
      data: {
        resources,
        discussions,
        query
      }
    });
  } catch (error) {
    console.error('Search error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error performing search'
    });
  }
});

module.exports = router;
