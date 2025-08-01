-- Create recordings table
CREATE TABLE IF NOT EXISTS recordings (
    id SERIAL PRIMARY KEY,
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP,
    file_path TEXT NOT NULL,
    thumbnail_path TEXT,
    camera_id TEXT,
    trigger_type TEXT NOT NULL, -- 'motion', 'person', 'scheduled'
    detected_objects JSONB
);

-- Create cameras table
CREATE TABLE IF NOT EXISTS cameras (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    status TEXT DEFAULT 'inactive',
    last_active TIMESTAMP,
    settings JSONB DEFAULT '{}'::jsonb
);

-- Create alerts table
CREATE TABLE IF NOT EXISTS alerts (
    id SERIAL PRIMARY KEY,
    camera_id INTEGER REFERENCES cameras(id),
    type TEXT NOT NULL, -- 'email', 'sms'
    threshold INTEGER DEFAULT 1,
    schedule JSONB, -- Store scheduling information
    enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create alert_logs table
CREATE TABLE IF NOT EXISTS alert_logs (
    id SERIAL PRIMARY KEY,
    alert_id INTEGER REFERENCES alerts(id),
    camera_id INTEGER REFERENCES cameras(id),
    triggered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    detection_count INTEGER,
    notification_sent BOOLEAN DEFAULT false
);

-- Add notifications settings to users table
ALTER TABLE users ADD COLUMN IF NOT EXISTS notification_settings JSONB DEFAULT '{
    "email": true,
    "sms": false,
    "schedule": {
        "enabled": false,
        "start_time": "00:00",
        "end_time": "23:59"
    }
}'::jsonb;
