-- Create users table for authentication
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create detection_logs table for tracking detections
CREATE TABLE IF NOT EXISTS detection_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    detection_count INTEGER DEFAULT 0,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    image_path VARCHAR(500),
    notes TEXT
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_detection_logs_user_id ON detection_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_detection_logs_timestamp ON detection_logs(timestamp DESC);

-- Insert default admin user (password: admin123)
INSERT INTO users (username, email, password) 
VALUES ('admin', 'admin@example.com', '$2a$10$rKZ.QJ8mKqKH8yF5G5VhJuK3wZ9tKQJ8aKqKH8yF5G5VhJuK3wZ9t')
ON CONFLICT (email) DO NOTHING;
