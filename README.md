# FarmConnect - Empowering Farmers, Inspiring Society

A comprehensive farming platform that connects farmers with resources, experts, and opportunities to cultivate a sustainable future for agriculture and society.

## 🌾 Features

### For Farmers
- Access to modern farming techniques and crop guides
- Government schemes and subsidies information
- Marketplace to connect with buyers and agri-tech companies
- Community success stories and discussions
- Personalized dashboard and recommendations

### For Experts
- Create and share educational content
- Host Q&A sessions and webinars
- Provide crop-specific solutions
- Mentor farmers through discussion forums
- Analytics and consultation tracking

### For Public
- Awareness campaigns about farming importance
- Educational articles, videos, and infographics
- Discussion forums for engagement
- Volunteer and donation opportunities

### For Admins
- Content management and approval system
- User oversight and management
- Data accuracy monitoring
- Platform analytics and reporting

## 🚀 Technology Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern styling with animations
- **JavaScript (ES6+)** - Interactive functionality
- **Font Awesome** - Icons
- **Google Fonts** - Typography

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **MongoDB** - Database
- **Mongoose** - ODM for MongoDB
- **Socket.IO** - Real-time communication
- **JWT** - Authentication
- **Multer** - File uploads
- **Cloudinary** - Cloud storage (optional)

### Security & Validation
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **helmet** - Security headers
- **express-rate-limit** - Rate limiting

## 📁 Project Structure

```
farming/
├── frontend/                 # Frontend files
│   ├── index.html           # Main HTML file
│   ├── styles.css           # Styling
│   └── script.js            # Frontend JavaScript
├── backend/                  # Backend files
│   ├── models/              # Database models
│   │   ├── User.js          # User model
│   │   ├── Resource.js      # Resource model
│   │   ├── Discussion.js    # Discussion model
│   │   └── Marketplace.js   # Marketplace model
│   ├── routes/              # API routes
│   │   ├── auth.js          # Authentication routes
│   │   ├── farmer.js        # Farmer routes
│   │   ├── expert.js        # Expert routes
│   │   ├── public.js        # Public routes
│   │   ├── admin.js         # Admin routes
│   │   ├── upload.js        # File upload routes
│   │   └── discussion.js    # Discussion routes
│   ├── middleware/          # Express middleware
│   │   ├── auth.js          # Authentication middleware
│   │   ├── errorHandler.js  # Error handling
│   │   └── notFound.js      # 404 handling
│   ├── scripts/             # Utility scripts
│   │   └── seed.js          # Database seeding
│   ├── uploads/             # File upload directory
│   ├── server.js            # Main server file
│   ├── package.json         # Dependencies
│   └── .env.example         # Environment variables
└── README.md                # This file
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- npm or yarn

### 1. Clone the Repository
```bash
git clone <repository-url>
cd farming
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Environment Setup
Copy the environment example file and configure your variables:
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb://localhost:27017/farmconnect
JWT_SECRET=your-super-secret-jwt-key
JWT_EXPIRE=7d
```

### 4. Database Setup
Make sure MongoDB is running on your system or update the `MONGODB_URI` in your `.env` file to point to your MongoDB instance.

### 5. Seed the Database (Optional)
To populate the database with sample data:
```bash
npm run seed
```

### 6. Start the Development Server
```bash
# Start backend server
npm run dev

# Or start production server
npm start
```

### 7. Access the Application
- Frontend: Open `index.html` in your browser or serve it with a web server
- Backend API: http://localhost:5000
- API Health Check: http://localhost:5000/api/health

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update profile

### Farmer Endpoints
- `GET /api/farmer/dashboard` - Farmer dashboard
- `GET /api/farmer/resources` - Get farmer resources
- `POST /api/farmer/resources` - Create resource
- `GET /api/farmer/discussions` - Get discussions
- `POST /api/farmer/discussions` - Create discussion
- `GET /api/farmer/marketplace` - Get marketplace listings
- `POST /api/farmer/marketplace` - Create listing

### Expert Endpoints
- `GET /api/expert/dashboard` - Expert dashboard
- `GET /api/expert/profile` - Get expert profile
- `PUT /api/expert/profile` - Update expert profile
- `GET /api/expert/resources` - Get expert resources
- `POST /api/expert/resources` - Create resource
- `GET /api/expert/discussions` - Get discussions
- `POST /api/expert/discussions` - Create discussion

### Public Endpoints
- `GET /api/public/home` - Public homepage data
- `GET /api/public/resources` - Get public resources
- `GET /api/public/discussions` - Get public discussions
- `GET /api/public/experts` - Get verified experts
- `GET /api/public/campaigns` - Get awareness campaigns

### Admin Endpoints
- `GET /api/admin/dashboard` - Admin dashboard
- `GET /api/admin/users` - Get all users
- `PUT /api/admin/users/:id/status` - Update user status
- `GET /api/admin/resources` - Get all resources
- `PUT /api/admin/resources/:id/approve` - Approve resource
- `PUT /api/admin/resources/:id/reject` - Reject resource

### File Upload Endpoints
- `POST /api/upload/avatar` - Upload user avatar
- `POST /api/upload/images` - Upload images
- `POST /api/upload/documents` - Upload documents
- `DELETE /api/upload/:filename` - Delete file

## 🔐 Authentication

The platform uses JWT (JSON Web Tokens) for authentication:

1. **Registration**: Users can register with different roles (farmer, expert, public, admin)
2. **Login**: Returns access token and refresh token
3. **Protected Routes**: Most endpoints require a valid JWT token
4. **Role-based Access**: Different endpoints accessible based on user roles

## 💬 Real-time Features

The platform includes real-time discussion features using Socket.IO:

- **Live Messaging**: Real-time chat in discussions
- **Typing Indicators**: See when others are typing
- **Message Reactions**: React to messages with emojis
- **Online Status**: See who's online in discussions

## 📱 Responsive Design

The frontend is fully responsive and works on:
- Desktop computers
- Tablets
- Mobile devices

## 🎨 UI Features

- **Modern Design**: Clean, intuitive interface
- **Animations**: Smooth transitions and micro-interactions
- **Color Scheme**: Agricultural theme with green accents
- **Accessibility**: Semantic HTML and ARIA labels

## 🔧 Development

### Running Tests
```bash
npm test
```

### Code Style
The project follows standard JavaScript conventions and includes:
- ESLint configuration
- Prettier formatting
- Semantic HTML5
- Modular CSS

### Environment Variables
Key environment variables:
- `NODE_ENV` - Environment (development/production)
- `PORT` - Server port
- `MONGODB_URI` - Database connection string
- `JWT_SECRET` - JWT signing secret
- `CLIENT_URL` - Frontend URL for CORS

## 🚀 Deployment

### Production Build
1. Set `NODE_ENV=production` in your environment
2. Configure production database
3. Set up proper CORS origins
4. Configure file storage (Cloudinary recommended)
5. Set up SSL/TLS certificates

### Docker Deployment
```dockerfile
# Dockerfile example
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Email: support@farmconnect.com
- Check the documentation

## 🙏 Acknowledgments

- Farmers and agricultural experts who provided insights
- Open source community for the tools and libraries
- Agricultural organizations for resources and guidelines

---

**FarmConnect** - Empowering Farmers, Inspiring Society 🌾
