-- ====================================================================
-- SMART WASTE MANAGEMENT & CITIZEN REPORTING PLATFORM
-- Database: smart_waste_db
-- PostgreSQL Compatible DDL & Schema Script
-- ====================================================================

-- Step 1: Create Database (Run separately if creating from scratch)
-- CREATE DATABASE smart_waste_db;
-- \c smart_waste_db;

-- Step 2: Drop existing tables in reverse foreign key order (if needed)
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS waste_reports CASCADE;
DROP TABLE IF EXISTS driver_tasks CASCADE;
DROP TABLE IF EXISTS complaint_status_history CASCADE;
DROP TABLE IF EXISTS complaints CASCADE;
DROP TABLE IF EXISTS vehicles CASCADE;
DROP TABLE IF EXISTS drivers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- ====================================================================
-- 1. USERS TABLE
-- Stores Citizens, Drivers, and Municipal Administrators
-- ====================================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    user_code VARCHAR(50) UNIQUE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin', 'driver')),
    address TEXT,
    city VARCHAR(100) DEFAULT 'Ahmedabad',
    department VARCHAR(255),
    profile_image TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 2. DRIVERS TABLE
-- Stores Driver fleet details, vehicle association, and live GPS status
-- ====================================================================
CREATE TABLE IF NOT EXISTS drivers (
    id SERIAL PRIMARY KEY,
    driver_code VARCHAR(50) UNIQUE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    vehicle_number VARCHAR(100),
    vehicle_type VARCHAR(100),
    vehicle_id VARCHAR(50),
    zone VARCHAR(255),
    availability_status VARCHAR(50) DEFAULT 'Active' CHECK (availability_status IN ('Active', 'On Duty', 'Inactive', 'Off Duty')),
    rating NUMERIC(3, 2) DEFAULT 5.0,
    completed_tasks INT DEFAULT 0,
    active_tasks INT DEFAULT 0,
    latitude NUMERIC(10, 6) DEFAULT 23.0650,
    longitude NUMERIC(10, 6) DEFAULT 72.5100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 3. VEHICLES TABLE
-- Stores Municipal Sanitation Vehicles Fleet
-- ====================================================================
CREATE TABLE IF NOT EXISTS vehicles (
    id SERIAL PRIMARY KEY,
    vehicle_code VARCHAR(50) UNIQUE,
    vehicle_number VARCHAR(100) UNIQUE NOT NULL,
    type VARCHAR(100) NOT NULL,
    capacity VARCHAR(50),
    fuel_type VARCHAR(50),
    assigned_driver_id INT REFERENCES drivers(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'Available' CHECK (status IN ('Available', 'On Duty', 'Maintenance', 'Active')),
    last_service VARCHAR(50),
    gps_device_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 4. COMPLAINTS TABLE
-- Stores citizen reported waste complaints with GPS coords & photos
-- ====================================================================
CREATE TABLE IF NOT EXISTS complaints (
    id SERIAL PRIMARY KEY,
    complaint_number VARCHAR(50) UNIQUE NOT NULL,
    citizen_id INT REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255),
    description TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    priority VARCHAR(50) DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High')),
    image TEXT,
    proof_image TEXT,
    latitude NUMERIC(10, 6) DEFAULT 23.0784,
    longitude NUMERIC(10, 6) DEFAULT 72.5081,
    address TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'Pending' CHECK (status IN ('Pending', 'Assigned', 'In Progress', 'Collected', 'Completed', 'Resolved', 'Rejected')),
    assigned_driver_id INT REFERENCES drivers(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- ====================================================================
-- 5. COMPLAINT STATUS HISTORY TABLE
-- Audit timeline tracking for each status transition
-- ====================================================================
CREATE TABLE IF NOT EXISTS complaint_status_history (
    id SERIAL PRIMARY KEY,
    complaint_id INT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    status VARCHAR(100) NOT NULL,
    remarks TEXT,
    updated_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 6. DRIVER TASKS TABLE
-- Pickup and dispatch tasks assigned to drivers
-- ====================================================================
CREATE TABLE IF NOT EXISTS driver_tasks (
    id SERIAL PRIMARY KEY,
    complaint_id INT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    driver_id INT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    assigned_by INT REFERENCES users(id) ON DELETE SET NULL,
    task_status VARCHAR(50) DEFAULT 'Assigned',
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP WITH TIME ZONE,
    remarks TEXT
);

-- ====================================================================
-- 7. WASTE REPORTS TABLE
-- Analytical waste breakdown metrics
-- ====================================================================
CREATE TABLE IF NOT EXISTS waste_reports (
    id SERIAL PRIMARY KEY,
    complaint_id INT REFERENCES complaints(id) ON DELETE CASCADE,
    waste_type VARCHAR(100),
    estimated_volume VARCHAR(100),
    reported_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- 8. NOTIFICATIONS TABLE
-- Real-time user and driver push alerts
-- ====================================================================
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(100) DEFAULT 'info',
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ====================================================================
-- HIGH PERFORMANCE INDEXES
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_complaints_complaint_number ON complaints(complaint_number);
CREATE INDEX IF NOT EXISTS idx_complaints_citizen_id ON complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_assigned_driver_id ON complaints(assigned_driver_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints(created_at);
CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_status_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_tasks_driver_id ON driver_tasks(driver_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);

-- ====================================================================
-- INITIAL MUNICIPAL VEHICLES FLEET SEED (OPTIONAL)
-- ====================================================================
INSERT INTO vehicles (vehicle_code, vehicle_number, type, capacity, fuel_type, status, last_service)
VALUES 
  ('VEH-001', 'GJ-01-AB-1234', 'Compactor Truck', '5.0 Tons', 'CNG', 'Available', '10 Feb 2026'),
  ('VEH-002', 'GJ-01-CD-5678', 'Mini Tipper', '2.5 Tons', 'Electric', 'Available', '05 Feb 2026'),
  ('VEH-003', 'GJ-01-EF-9012', 'Dumper Placer', '8.0 Tons', 'Diesel', 'Available', '12 Feb 2026'),
  ('VEH-004', 'GJ-01-GH-3456', 'Mechanical Sweeper', '3.0 Tons', 'Electric', 'Available', '08 Feb 2026')
ON CONFLICT (vehicle_number) DO NOTHING;

-- End of SQL script
