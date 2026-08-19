# 🌍 Smart Waste Management & Citizen Reporting Platform

A production-grade, full-stack municipal waste management system connecting Citizens, Municipal Administrators, and Sanitation Drivers for real-time waste reporting, geospatial tracking, automated dispatch, and operational analytics.

---

## 🏗️ Architecture & Technology Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19 (Vite), Tailwind CSS, Lucide Icons, React Leaflet (OpenStreetMap), Recharts |
| **Backend** | Node.js, Express.js (REST API, Helmet, CORS, Morgan, Express-Validator) |
| **Database** | PostgreSQL with `pg` Connection Pooling & Parameterized Queries |
| **Authentication** | JSON Web Tokens (JWT) & bcrypt Password Hashing (Salt rounds: 10) |
| **File Storage** | Multer for live multipart image uploads (`backend/uploads/`) |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18+ or v20+
- **PostgreSQL**: Running locally on port `5432` (or `5462`)
  - Username: `postgres`
  - Password: `mrs@123`

---

### 2. Environment Configuration

#### Backend `.env` (`backend/.env`)
```env
PORT=5000
NODE_ENV=development

# PostgreSQL Configuration
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=mrs@123
DB_NAME=smart_waste_db

# JWT Configuration
JWT_SECRET=super_secret_jwt_key_smart_waste_management_2026_987654321
JWT_EXPIRES_IN=7d

# CORS Allowed Origin
CLIENT_URL=http://localhost:5173
```

#### Frontend `.env` (`.env`)
```env
VITE_API_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000
```

---

### 3. Database Initialization & Seeding

To automatically create the `smart_waste_db` database, tables, foreign keys, indexes, and seed sample data:

```bash
# Run database schema migration & seeding
npm run init-db
```

Or run seeding separately:
```bash
npm run seed
```

---

### 4. Running the Application

You can start both Frontend and Backend together with a single command from the project root:

```bash
# Start both Frontend (Vite) and Backend (Express) concurrently
npm run dev:all
```

Or start them individually in separate terminals:

```bash
# Terminal 1: Backend Server (Port 5000)
npm run server

# Terminal 2: Frontend App (Port 5173)
npm run dev
```

- **Frontend URL**: [http://localhost:5173](http://localhost:5173)
- **Backend API**: [http://localhost:5000/api](http://localhost:5000/api)
- **API Health Check**: [http://localhost:5000/api/health](http://localhost:5000/api/health)

---

## 🔑 Test Login Accounts

All accounts are pre-seeded with bcrypt-hashed passwords in PostgreSQL:

| Role | Email | Password | Features / Dashboard |
|---|---|---|---|
| 👑 **Administrator** | `admin@example.com` *(or `admin@gmail.com`)* | `Admin@123` *(or `123456`)* | Full control center, complaint dispatch, driver management, interactive map, fleet vehicles, real-time analytics |
| 👤 **Citizen** | `citizen@example.com` *(or `citizen@gmail.com`)* | `Citizen@123` *(or `123456`)* | Report waste with GPS & photo upload, track complaints live, 7-step timeline, profile & notifications |
| 🚛 **Driver** | `driver@example.com` *(or `driver@gmail.com`)* | `Driver@123` *(or `123456`)* | View assigned tasks, route map, update status to "On the Way" / "Completed", attach completion proof photo |

---

## 📡 REST API Endpoints Overview

### 🔐 Authentication (`/api/auth`)
- `POST /api/auth/register` - Register a new citizen account
- `POST /api/auth/login` - Authenticate and return JWT token + user details
- `GET /api/auth/me` - Get current authenticated user profile
- `POST /api/auth/logout` - Invalidate session

### 🗑️ Complaints (`/api/complaints`)
- `POST /api/complaints` - Create a complaint (Supports multipart image upload)
- `GET /api/complaints` - List all complaints (with filters: `status`, `category`, `priority`, `search`)
- `GET /api/complaints/my` - List complaints belonging to the logged-in citizen
- `GET /api/complaints/:id` - Get complaint by ID or reference number (`#CM...`) with timeline history
- `GET /api/complaints/:id/history` - Get status change history
- `PUT /api/complaints/:id/status` - Update complaint status (with completion proof photo)
- `PUT /api/complaints/:id/assign-driver` - Assign driver to pending complaint (Admin only)
- `DELETE /api/complaints/:id` - Delete complaint (Admin only)

### 🚛 Drivers & Tasks (`/api/drivers` & `/api/tasks`)
- `GET /api/drivers` - List all drivers with active task count & assigned vehicle
- `GET /api/drivers/:id` - Get single driver details
- `PUT /api/drivers/:id/status` - Update driver availability (`Active` / `On Leave`)
- `PUT /api/drivers/:id/location` - Update driver live GPS coordinates
- `GET /api/tasks/my` - Get assigned tasks for current driver
- `PUT /api/tasks/:id/status` - Driver updates task status

### 📊 Admin Analytics & Management (`/api/admin` & `/api/users` & `/api/vehicles`)
- `GET /api/admin/dashboard` - Live aggregated dashboard metrics directly from PostgreSQL
- `GET /api/users` - List all registered accounts (Admin only)
- `GET /api/users/citizens` - List citizens with complaint submission count
- `GET /api/users/profile` - Get user profile
- `PUT /api/users/profile` - Update profile details & avatar photo
- `PUT /api/users/change-password` - Update password securely
- `GET /api/vehicles` - List waste collection fleet vehicles
- `PUT /api/vehicles/:id/status` - Update vehicle operational status

### 🔔 Notifications (`/api/notifications`)
- `GET /api/notifications` - Get user's notifications
- `PUT /api/notifications/:id/read` - Mark single notification as read
- `PUT /api/notifications/read-all` - Mark all notifications as read

---

## 🛡️ Security Features
- **JWT Protection**: All sensitive endpoints require `Bearer <token>`.
- **Role Guards**: Strict authorization (`citizen`, `admin`, `driver`) middleware.
- **Password Security**: Passwords hashed using `bcryptjs` with 10 salt rounds.
- **SQL Injection Prevention**: 100% parameterized SQL queries via `pg.Pool`.
- **Input Validation**: `express-validator` checks on body, parameters, and query inputs.
- **MIME & Size Limits**: Image uploads validated for `image/jpeg`, `image/png`, `image/webp` (Max 5MB).
- **Environment Isolation**: Database credentials and secrets stored only in `.env` (added to `.gitignore`).
