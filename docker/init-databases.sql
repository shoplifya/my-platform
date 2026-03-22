-- Create separate databases for each microservice
-- This implements database-per-service pattern

CREATE DATABASE auth_db;
CREATE DATABASE tenant_db;
CREATE DATABASE catalog_db;
CREATE DATABASE theme_db;
CREATE DATABASE payment_db;
CREATE DATABASE notification_db;
CREATE DATABASE mobile_db;

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE auth_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE tenant_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE catalog_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE theme_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE payment_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE notification_db TO postgres;
GRANT ALL PRIVILEGES ON DATABASE mobile_db TO postgres;
