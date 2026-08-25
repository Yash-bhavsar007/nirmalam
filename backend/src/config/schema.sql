-- Smart Waste Management System Database Schema
-- Database: smart_waste_db

-- Drop tables in proper reverse-foreign-key order if needed
DROP TABLE IF EXISTS notifications CASCADE;
DROP TABLE IF EXISTS waste_reports CASCADE;
DROP TABLE IF EXISTS driver_tasks CASCADE;
DROP TABLE IF EXISTS driver_locations CASCADE;
DROP TABLE IF EXISTS complaint_status_history CASCADE;
DROP TABLE IF EXISTS complaints CASCADE;
DROP TABLE IF EXISTS vehicles CASCADE;
DROP TABLE IF EXISTS drivers CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    user_code VARCHAR(50) UNIQUE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    phone VARCHAR(50),
    password VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'citizen' CHECK (role IN ('citizen', 'admin', 'sanitation_worker', 'driver')),
    address TEXT,
    city VARCHAR(100) DEFAULT 'Ahmedabad',
    department VARCHAR(255),
    profile_image TEXT,
    green_credits INT DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. DRIVERS TABLE
CREATE TABLE IF NOT EXISTS drivers (
    id SERIAL PRIMARY KEY,
    driver_code VARCHAR(50) UNIQUE,
    user_id INT REFERENCES users(id) ON DELETE CASCADE,
    vehicle_number VARCHAR(100),
    vehicle_type VARCHAR(100),
    vehicle_id VARCHAR(50),
    zone VARCHAR(255),
    availability_status VARCHAR(50) DEFAULT 'Active',
    rating NUMERIC(3, 2) DEFAULT 4.8,
    completed_tasks INT DEFAULT 0,
    active_tasks INT DEFAULT 0,
    current_latitude NUMERIC(10, 6) DEFAULT 23.0650,
    current_longitude NUMERIC(10, 6) DEFAULT 72.5100,
    location_accuracy NUMERIC(8, 2),
    last_location_update TIMESTAMP WITH TIME ZONE,
    latitude NUMERIC(10, 6) DEFAULT 23.0650,
    longitude NUMERIC(10, 6) DEFAULT 72.5100,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. DRIVER LOCATIONS HISTORY (Real-Time GPS Breadcrumbs)
CREATE TABLE IF NOT EXISTS driver_locations (
    id SERIAL PRIMARY KEY,
    driver_id INT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    accuracy NUMERIC(8, 2),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. VEHICLES TABLE
CREATE TABLE IF NOT EXISTS vehicles (
    id SERIAL PRIMARY KEY,
    vehicle_code VARCHAR(50) UNIQUE,
    vehicle_number VARCHAR(100) UNIQUE NOT NULL,
    type VARCHAR(100) NOT NULL,
    capacity VARCHAR(50),
    fuel_type VARCHAR(50),
    assigned_driver_id INT REFERENCES drivers(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'Available',
    last_service VARCHAR(50),
    gps_device_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. COMPLAINTS TABLE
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
    ml_data JSONB,
    ai_recommendation VARCHAR(50) DEFAULT 'ACCEPT_FOR_REVIEW',
    ai_category VARCHAR(100),
    ai_confidence NUMERIC(5, 2),
    ai_risk_score NUMERIC(5, 2) DEFAULT 0.0,
    ai_risk_level VARCHAR(50) DEFAULT 'low',
    ai_is_duplicate BOOLEAN DEFAULT FALSE,
    ai_is_spoof BOOLEAN DEFAULT FALSE,
    credit_decision VARCHAR(50) DEFAULT NULL CHECK (credit_decision IN ('APPROVED', 'REJECTED', 'FRAUD', 'REVERSED')),
    credit_decision_reason TEXT DEFAULT NULL,
    credit_decision_by INT REFERENCES users(id) ON DELETE SET NULL,
    credit_decision_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
    credit_transaction_id INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

-- 5. GREEN CREDIT TRANSACTIONS LEDGER (Immutable Ledger)
CREATE TABLE IF NOT EXISTS green_credit_transactions (
    id SERIAL PRIMARY KEY,
    transaction_code VARCHAR(50) UNIQUE NOT NULL,
    citizen_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    complaint_id INT REFERENCES complaints(id) ON DELETE SET NULL,
    transaction_type VARCHAR(50) NOT NULL CHECK (transaction_type IN ('EARNED', 'PENALTY', 'REVERSAL')),
    amount INT NOT NULL,
    previous_balance INT NOT NULL,
    new_balance INT NOT NULL,
    reason TEXT NOT NULL,
    admin_id INT REFERENCES users(id) ON DELETE SET NULL,
    reference_transaction_id INT REFERENCES green_credit_transactions(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. COMPLAINT STATUS HISTORY
CREATE TABLE IF NOT EXISTS complaint_status_history (
    id SERIAL PRIMARY KEY,
    complaint_id INT NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
    status VARCHAR(100) NOT NULL,
    remarks TEXT,
    updated_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. DRIVER TASKS TABLE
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

-- 8. WASTE REPORTS TABLE
CREATE TABLE IF NOT EXISTS waste_reports (
    id SERIAL PRIMARY KEY,
    complaint_id INT REFERENCES complaints(id) ON DELETE CASCADE,
    waste_type VARCHAR(100),
    estimated_volume VARCHAR(100),
    reported_by INT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sender_id INT REFERENCES users(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(100) DEFAULT 'info',
    priority VARCHAR(50) DEFAULT 'Normal',
    target_type VARCHAR(50) DEFAULT 'individual',
    broadcast_id VARCHAR(50),
    action_url VARCHAR(255),
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- INDEXES FOR MAXIMUM QUERY PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_complaints_complaint_number ON complaints(complaint_number);
CREATE INDEX IF NOT EXISTS idx_complaints_citizen_id ON complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_assigned_driver_id ON complaints(assigned_driver_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_credit_decision ON complaints(credit_decision);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints(category);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints(created_at);
CREATE INDEX IF NOT EXISTS idx_gc_transactions_citizen_id ON green_credit_transactions(citizen_id);
CREATE INDEX IF NOT EXISTS idx_gc_transactions_complaint_id ON green_credit_transactions(complaint_id);
CREATE INDEX IF NOT EXISTS idx_gc_transactions_created_at ON green_credit_transactions(created_at);
CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_status_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_tasks_driver_id ON driver_tasks(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_locations_driver_id ON driver_locations(driver_id);
CREATE INDEX IF NOT EXISTS idx_driver_locations_created_at ON driver_locations(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_sender_id ON notifications(sender_id);
CREATE INDEX IF NOT EXISTS idx_notifications_broadcast_id ON notifications(broadcast_id);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);
