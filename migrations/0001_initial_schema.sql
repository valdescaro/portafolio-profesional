-- Migration number: 0001 	 2026-12-07T12:01:07.585Z

CREATE TABLE IF NOT EXISTS visits (
    session_id TEXT PRIMARY KEY NOT NULL,
    first_seen INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    CHECK (last_seen >= first_seen)
);

CREATE INDEX IF NOT EXISTS idx_visits_first_seen
ON visits (first_seen);

CREATE INDEX IF NOT EXISTS idx_visits_last_seen
ON visits (last_seen);
