CREATE TABLE IF NOT EXISTS smarthome_devices (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    room VARCHAR(120) DEFAULT '',
    brand VARCHAR(120) DEFAULT '',
    model VARCHAR(120) DEFAULT '',
    protocol VARCHAR(40) NOT NULL DEFAULT 'tuya_wifi',
    ip_address VARCHAR(64) DEFAULT '',
    mac_address VARCHAR(64) DEFAULT '',
    external_id VARCHAR(128) DEFAULT '',
    product_key VARCHAR(128) DEFAULT '',
    protocol_version VARCHAR(16) DEFAULT '',
    local_key VARCHAR(128) DEFAULT '',
    channels INTEGER NOT NULL DEFAULT 1,
    notes TEXT DEFAULT '',
    raw_discovery_json TEXT DEFAULT '',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_smarthome_devices_external_id
    ON smarthome_devices (external_id);

CREATE INDEX IF NOT EXISTS idx_smarthome_devices_ip
    ON smarthome_devices (ip_address);
