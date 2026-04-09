@echo off
echo Starting FarmConnect Backend Server...
echo.
echo Make sure MongoDB is running before starting the server.
echo.

REM Check if node_modules exists
if not exist "node_modules" (
    echo Installing dependencies...
    npm install
    echo.
)

REM Check if .env exists
if not exist ".env" (
    echo Creating .env file from template...
    copy .env.example .env
    echo Please edit .env file with your configuration.
    echo.
)

REM Seed the database (optional)
echo Seeding database with sample data...
npm run seed

REM Start the server
echo.
echo Starting server...
echo Server will run on: http://localhost:5000
echo API Health Check: http://localhost:5000/api/health
echo.
echo Press Ctrl+C to stop the server
echo.

npm run dev
