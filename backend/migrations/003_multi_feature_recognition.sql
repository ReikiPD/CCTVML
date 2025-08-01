-- ========== MIGRATION FOR MULTI-FEATURE RECOGNITION ==========
-- Add columns to support person recognition features

-- Create migration history table if not exists
CREATE TABLE IF NOT EXISTS migration_history (
    id SERIAL PRIMARY KEY,
    filename VARCHAR(255) UNIQUE NOT NULL,
    executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Add columns to detections table for recognition data
ALTER TABLE detections 
ADD COLUMN IF NOT EXISTS person_id INTEGER,
ADD COLUMN IF NOT EXISTS is_new_person BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS similarity_score DECIMAL(5,4) DEFAULT 0.0,
ADD COLUMN IF NOT EXISTS has_face BOOLEAN DEFAULT false;

-- Create indexes if not exists
CREATE INDEX IF NOT EXISTS idx_detections_person_id ON detections(person_id);
CREATE INDEX IF NOT EXISTS idx_detections_timestamp_person ON detections(timestamp_sec, person_id);

-- Create table for person recognition logs
CREATE TABLE IF NOT EXISTS person_recognition_logs (
    id SERIAL PRIMARY KEY,
    person_id INTEGER NOT NULL,
    first_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_duration_seconds DECIMAL(10,2) DEFAULT 0.0,
    session_count INTEGER DEFAULT 1,
    max_similarity_score DECIMAL(5,4) DEFAULT 0.0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for person recognition logs
CREATE INDEX IF NOT EXISTS idx_person_logs_person_id ON person_recognition_logs(person_id);
CREATE INDEX IF NOT EXISTS idx_person_logs_last_seen ON person_recognition_logs(last_seen);

-- Create table for recognition settings per user
CREATE TABLE IF NOT EXISTS recognition_settings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    similarity_threshold DECIMAL(3,2) DEFAULT 0.70,
    alarm_enabled BOOLEAN DEFAULT true,
    distance_threshold INTEGER DEFAULT 200,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);

-- Insert comment for migration tracking
INSERT INTO migration_history (filename, executed_at) 
VALUES ('003_multi_feature_recognition.sql', CURRENT_TIMESTAMP)
ON CONFLICT (filename) DO NOTHING;
