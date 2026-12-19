CREATE TABLE IF NOT EXISTS api_keys (id TEXT PRIMARY KEY, name TEXT NOT NULL, key_hash TEXT NOT NULL, scopes TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL, last_used_at TEXT, expires_at TEXT, revoked_at TEXT);
CREATE INDEX IF NOT EXISTS api_keys_created_idx ON api_keys(created_at DESC);
CREATE INDEX IF NOT EXISTS archive_data_gallery_id_idx ON archive_data(gallery_id, id);
CREATE INDEX IF NOT EXISTS archive_data_gallery_identifier_idx ON archive_data(gallery_id, identifier);
