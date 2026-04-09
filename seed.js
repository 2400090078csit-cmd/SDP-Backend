const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// Import models
const User = require('../models/User');
const Resource = require('../models/Resource');
const Discussion = require('../models/Discussion');
const Marketplace = require('../models/Marketplace');

// Sample data
const sampleUsers = [
  {
    name: 'Admin User',
    email: 'admin@farmconnect.com',
    username: 'admin',
    password: 'admin123',
    role: 'admin',
    profile: {
      bio: 'System administrator for FarmConnect platform'
    }
  },
  {
    name: 'John Farmer',
    email: 'john@farmer.com',
    username: 'johnfarmer',
    password: 'farmer123',
    role: 'farmer',
    profile: {
      bio: 'Experienced farmer specializing in organic farming',
      phone: '+1234567890',
      location: {
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India'
      }
    },
    farmerProfile: {
      farmSize: 10,
      farmType: 'organic',
      mainCrops: ['wheat', 'rice', 'vegetables'],
      yearsOfExperience: 15,
      certifications: ['Organic Certified'],
      farmName: 'Green Valley Farm'
    }
  },
  {
    name: 'Sarah Expert',
    email: 'sarah@expert.com',
    username: 'sarahexpert',
    password: 'expert123',
    role: 'expert',
    profile: {
      bio: 'Agricultural scientist with expertise in sustainable farming',
      phone: '+0987654321',
      location: {
        city: 'Bangalore',
        state: 'Karnataka',
        country: 'India'
      }
    },
    expertProfile: {
      specialization: ['soil-health', 'organic-farming', 'sustainability'],
      qualifications: ['PhD in Agriculture', 'MSc Soil Science'],
      experience: 10,
      institution: 'Indian Agricultural Research Institute',
      verified: true,
      rating: 4.8,
      totalConsultations: 150
    }
  },
  {
    name: 'Mike Public',
    email: 'mike@public.com',
    username: 'mikepublic',
    password: 'public123',
    role: 'public',
    profile: {
      bio: 'Agriculture enthusiast and supporter of local farmers',
      location: {
        city: 'Mumbai',
        state: 'Maharashtra',
        country: 'India'
      }
    }
  }
];

const sampleResources = [
  {
    title: 'Introduction to Organic Farming',
    description: 'A comprehensive guide to getting started with organic farming practices',
    content: 'Organic farming is a method of crop and livestock production that involves much more than choosing not to use pesticides, fertilizers, genetically modified organisms, antibiotics, and growth hormones...',
    type: 'guide',
    category: 'organic-farming',
    tags: ['organic', 'beginner', 'sustainability'],
    targetAudience: ['beginner'],
    difficulty: 'beginner',
    readingTime: 15,
    crop: ['vegetables', 'fruits'],
    region: ['india', 'asia']
  },
  {
    title: 'Modern Irrigation Techniques',
    description: 'Learn about drip irrigation and other water-saving methods',
    content: 'Water scarcity is a major challenge in agriculture. Modern irrigation techniques can help farmers optimize water usage while improving crop yields...',
    type: 'tutorial',
    category: 'irrigation',
    tags: ['irrigation', 'water', 'technology'],
    targetAudience: ['intermediate'],
    difficulty: 'intermediate',
    readingTime: 20,
    crop: ['all'],
    region: ['india']
  },
  {
    title: 'Government Schemes for Farmers 2024',
    description: 'Latest government schemes and subsidies available for farmers',
    content: 'The government has launched several schemes to support farmers and promote agricultural development...',
    type: 'scheme',
    category: 'policy',
    tags: ['government', 'schemes', 'subsidies'],
    targetAudience: ['all'],
    difficulty: 'beginner',
    readingTime: 10,
    crop: ['all'],
    region: ['india']
  }
];

const sampleDiscussions = [
  {
    title: 'Best practices for tomato cultivation',
    description: 'Looking for advice on growing tomatoes in my small farm',
    category: 'crop-issues',
    type: 'question',
    tags: ['tomato', 'cultivation', 'vegetables']
  },
  {
    title: 'Organic certification process',
    description: 'Discussion about the organic certification process and its benefits',
    category: 'organic-farming',
    type: 'discussion',
    tags: ['organic', 'certification', 'process']
  },
  {
    title: 'Monsoon farming challenges',
    description: 'Sharing experiences and solutions for monsoon season farming',
    category: 'weather',
    type: 'discussion',
    tags: ['monsoon', 'weather', 'challenges']
  }
];

const sampleMarketplace = [
  {
    title: 'Organic Tomatoes - Fresh from Farm',
    description: 'Premium quality organic tomatoes grown without pesticides',
    type: 'product',
    category: 'crops',
    price: {
      amount: 50,
      currency: 'INR',
      unit: 'kg',
      negotiable: true
    },
    quantity: {
      available: 100,
      unit: 'kg',
      minimumOrder: 5
    },
    location: {
      address: '123 Farm Road',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India'
    },
    quality: {
      grade: 'A',
      certified: true,
      certifications: ['Organic Certified'],
      organic: true,
      gmo: false
    },
    contacts: {
      phone: '+1234567890',
      email: 'john@farmer.com',
      preferred: 'phone'
    },
    tags: ['organic', 'tomato', 'fresh', 'vegetables']
  },
  {
    title: 'Agricultural Consultation Service',
    description: 'Expert consultation for improving farm productivity',
    type: 'service',
    category: 'consulting',
    price: {
      amount: 1000,
      currency: 'INR',
      unit: 'hour',
      negotiable: false
    },
    quantity: {
      available: 40,
      unit: 'hour',
      minimumOrder: 1
    },
    location: {
      address: '456 Expert Street',
      city: 'Bangalore',
      state: 'Karnataka',
      country: 'India'
    },
    contacts: {
      phone: '+0987654321',
      email: 'sarah@expert.com',
      preferred: 'email'
    },
    tags: ['consultation', 'expert', 'productivity', 'advice']
  }
];

// Seed function
const seedDatabase = async () => {
  try {
    // Connect to database
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/farmconnect');
    console.log('✅ Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await Resource.deleteMany({});
    await Discussion.deleteMany({});
    await Marketplace.deleteMany({});
    console.log('🗑️  Cleared existing data');

    // Create users
    const createdUsers = [];
    for (const userData of sampleUsers) {
      const salt = await bcrypt.genSalt(12);
      userData.password = await bcrypt.hash(userData.password, salt);
      
      const user = new User(userData);
      await user.save();
      createdUsers.push(user);
    }
    console.log('👥 Created sample users');

    // Create resources
    const farmer = createdUsers.find(u => u.role === 'farmer');
    const expert = createdUsers.find(u => u.role === 'expert');
    
    for (let i = 0; i < sampleResources.length; i++) {
      const resourceData = sampleResources[i];
      resourceData.author = i % 2 === 0 ? farmer._id : expert._id;
      resourceData.status = 'approved';
      resourceData.publishedAt = new Date();
      
      const resource = new Resource(resourceData);
      await resource.save();
    }
    console.log('📚 Created sample resources');

    // Create discussions
    for (let i = 0; i < sampleDiscussions.length; i++) {
      const discussionData = sampleDiscussions[i];
      discussionData.author = createdUsers[i % createdUsers.length]._id;
      discussionData.visibility = 'public';
      
      const discussion = new Discussion(discussionData);
      await discussion.save();
      
      // Add some sample messages
      const messageData = {
        sender: expert._id,
        content: 'This is a great topic! Here are my thoughts on this matter...',
        type: 'text'
      };
      await discussion.addMessage(messageData);
    }
    console.log('💬 Created sample discussions');

    // Create marketplace listings
    for (let i = 0; i < sampleMarketplace.length; i++) {
      const listingData = sampleMarketplace[i];
      listingData.seller = i % 2 === 0 ? farmer._id : expert._id;
      
      const listing = new Marketplace(listingData);
      await listing.save();
    }
    console.log('🛒 Created sample marketplace listings');

    console.log('🎉 Database seeded successfully!');
    console.log('\n📋 Login Credentials:');
    console.log('Admin: admin@farmconnect.com / admin123');
    console.log('Farmer: john@farmer.com / farmer123');
    console.log('Expert: sarah@expert.com / expert123');
    console.log('Public: mike@public.com / public123');

  } catch (error) {
    console.error('❌ Error seeding database:', error);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from MongoDB');
    process.exit(0);
  }
};

// Run seed function
seedDatabase();
