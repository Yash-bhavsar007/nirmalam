# Nirmalam - Smart Waste Management System

Nirmalam is a web-based waste management system developed to make the process of reporting and managing waste complaints easier.

The system provides separate portals for citizens, administrators and waste collection drivers. Citizens can report waste by uploading an image and location. Administrators can manage complaints and assign them to drivers. Drivers can view their assigned complaints, check the location on a map and update the collection status.

---

## Project Objective

The main objective of Nirmalam is to provide a single platform for managing waste-related complaints.

The system is designed to:

* Allow citizens to report waste problems online.
* Store the complaint location and uploaded image.
* Help administrators manage and assign complaints.
* Allow drivers to view their assigned collection tasks.
* Track the progress of complaints.
* Use maps and location information for waste collection.
* Provide basic information and analytics to the administrator.

---

## Main Features

### Citizen Portal

* Citizen registration and login
* Submit a waste complaint
* Upload an image with the complaint
* Add/capture waste location
* View submitted complaints
* Check complaint status
* View complaint history and timeline
* Receive notifications
* Manage profile

### Admin Portal

* Admin login
* Dashboard with complaint statistics
* View all complaints
* Search and filter complaints
* View complaint details and images
* Assign complaints to drivers
* Manage users
* Manage drivers
* Manage collection vehicles
* View complaint locations on a map
* Monitor complaint and driver information

### Driver Portal

* Driver login
* View assigned complaints/tasks
* View waste complaint details
* View complaint location on a map
* Update driver location
* Change task status
* Mark a task as "On the Way"
* Mark a task as "Completed"
* Upload completion proof
* View assigned vehicle information

### Map and Location

The project uses OpenStreetMap with React Leaflet for map-related functionality.

The map is used for:

* Selecting/viewing waste complaint locations
* Displaying complaint locations
* Viewing driver locations
* Showing routes for assigned tasks

---

## Technology Stack

| Part             | Technology                   |
| ---------------- | ---------------------------- |
| Frontend         | React 19, Vite               |
| Styling          | Tailwind CSS                 |
| Icons            | Lucide React                 |
| Maps             | React Leaflet, OpenStreetMap |
| Charts           | Recharts                     |
| Backend          | Node.js, Express.js          |
| Database         | PostgreSQL                   |
| Database Library | pg                           |
| Authentication   | JWT                          |
| Password Hashing | bcrypt / bcryptjs            |
| Image Upload     | Multer                       |
| Validation       | express-validator            |
| Security         | Helmet                       |
| API              | REST API                     |

---

## Project Structure

```text
Nirmalam/
│
├── backend/
│   ├── src/
│   ├── uploads/
│   ├── .env
│   └── package.json
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── services/
│   └── ...
│
├── public/
├── package.json
├── .gitignore
└── README.md
```

The folder structure may change as the project is developed.

---

## Requirements

Before running the project, install:

* Node.js 18 or later
* npm
* PostgreSQL
* Git

You can check the installed versions using:

```bash
node --version
npm --version
psql --version
```

---

## Installation

### 1. Clone the project

```bash
git clone <repository-url>
cd Nirmalam
```

### 2. Install dependencies

From the project directory:

```bash
npm install
```

If the backend has its own `package.json`:

```bash
cd backend
npm install
cd ..
```

---

## Database Setup

Create a PostgreSQL database:

```sql
CREATE DATABASE smart_waste_db;
```

The backend uses PostgreSQL through the `pg` package.

If the project contains the database initialization scripts, run:

```bash
npm run init-db
```

To insert sample data:

```bash
npm run seed
```

---

## Environment Variables

Create a `.env` file in the backend directory.

Example:

```env
PORT=5000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_password
DB_NAME=smart_waste_db

JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d

CLIENT_URL=http://localhost:5173
```

For the frontend, create `.env` in the project root:

```env
VITE_API_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000
```

Do not upload `.env` files to GitHub.

---

## Running the Project

The frontend and backend can be started together using:

```bash
npm run dev:all
```

Or they can be started separately.

### Backend

```bash
npm run server
```

Backend API:

```text
http://localhost:5000/api
```

Health check:

```text
http://localhost:5000/api/health
```

### Frontend

Open another terminal:

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

---

## API Overview

### Authentication

```text
POST /api/auth/register
POST /api/auth/login
GET  /api/auth/me
POST /api/auth/logout
```

### Complaints

```text
POST   /api/complaints
GET    /api/complaints
GET    /api/complaints/my
GET    /api/complaints/:id
GET    /api/complaints/:id/history
PUT    /api/complaints/:id/status
PUT    /api/complaints/:id/assign-driver
DELETE /api/complaints/:id
```

### Drivers and Tasks

```text
GET /api/drivers
GET /api/drivers/:id
PUT /api/drivers/:id/status
PUT /api/drivers/:id/location

GET /api/tasks/my
PUT /api/tasks/:id/status
```

### Admin

```text
GET /api/admin/dashboard
GET /api/users
GET /api/users/citizens
```

### Vehicles

```text
GET /api/vehicles
PUT /api/vehicles/:id/status
```

### Notifications

```text
GET /api/notifications
PUT /api/notifications/:id/read
PUT /api/notifications/read-all
```

---

## Security

The backend includes the following security measures:

* JWT authentication
* Role-based access for citizen, driver and admin
* Password hashing using bcrypt
* Parameterized SQL queries
* Request validation using express-validator
* Helmet middleware
* CORS configuration
* Image type validation
* 5 MB image upload limit
* Environment variables for database credentials and secrets

---

## Current Implementation Status

| Feature                   | Status                |
| ------------------------- | --------------------- |
| Citizen Portal            | Completed             |
| Admin Portal              | Completed             |
| Driver Portal             | Completed             |
| PostgreSQL Database       | Completed             |
| Authentication            | Completed             |
| Complaint Management      | Completed             |
| Image Upload              | Completed             |
| Complaint Tracking        | Completed             |
| Driver Assignment         | Completed             |
| Driver Task Management    | Completed             |
| Notifications             | Completed             |
| OpenStreetMap Integration | Completed             |
| GPS Location              | Implemented / Testing |
| Admin Dashboard           | Completed             |
| Vehicle Management        | Completed             |
| Route Display             | Implemented / Testing |
| ML Image Validation       | In Progress           |
| Route Optimization        | In Progress           |
| Deployment                | Pending               |

The implementation status may be updated as development continues.

---

## Future Scope

Some features that can be added or improved in future versions are:

* Better waste image classification using ML
* Automatic complaint priority detection
* Improved route optimization for multiple complaints
* Real-time driver tracking
* Mobile application
* Smart dustbin/IoT integration
* Waste collection prediction
* More detailed reports and analytics
* Cloud deployment

---

## Project Name

**Nirmalam**

**Smart Waste Management System**

This project is developed as an academic project to demonstrate the use of web development, database management, REST APIs, authentication, mapping and machine learning in a real-world waste management application.
