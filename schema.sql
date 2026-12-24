-- Optional PostgreSQL schema for scaling Hatch & Snatch beyond single-node JSON persistence
-- The default production server runs with zero external dependencies using atomic JSON disk storage (DATABASE_PATH).

CREATE TABLE IF NOT EXISTS accounts (
    token TEXT PRIMARY KEY,
    player_id TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    cash DOUBLE PRECISION NOT NULL DEFAULT 100,
    total_earned DOUBLE PRECISION NOT NULL DEFAULT 0,
    steals_completed INTEGER NOT NULL DEFAULT 0,
    steals_defended INTEGER NOT NULL DEFAULT 0,
    hatches_completed INTEGER NOT NULL DEFAULT 0,
    base_name TEXT NOT NULL DEFAULT 'Sunny Nest',
    base_theme TEXT NOT NULL DEFAULT 'emerald',
    upgrades_json JSONB NOT NULL DEFAULT '{"gate":0,"shield":0,"alarm":0,"slots":0,"incubator":0,"income":0}'::jsonb,
    eggs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    creatures_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    discovered_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_accounts_total_earned ON accounts (total_earned DESC);
CREATE INDEX IF NOT EXISTS idx_accounts_cash ON accounts (cash DESC);

CREATE TABLE IF NOT EXISTS match_events (
    id BIGSERIAL PRIMARY KEY,
    room_code TEXT NOT NULL,
    event_type TEXT NOT NULL,
    actor_id TEXT,
    target_id TEXT,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
