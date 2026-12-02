-- GeckoTab schema, release 1.

CREATE TABLE users (
  id INTEGER PRIMARY KEY,               -- Telegram user id
  chat_id INTEGER NOT NULL,
  username TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  plan TEXT NOT NULL DEFAULT 'free',    -- free | premium
  premium_until INTEGER,                -- unix ms; NULL with plan=premium means manual lifetime
  premium_source TEXT,                  -- solanapay | manual
  paused INTEGER NOT NULL DEFAULT 0,
  safety_day TEXT,                      -- YYYY-MM-DD of the counter below
  safety_used INTEGER NOT NULL DEFAULT 0,
  pending TEXT,                         -- JSON: what the next text message answers (e.g. price level)
  ref_by INTEGER,
  created_at INTEGER NOT NULL
);

-- What each user watches, with the user's own alert rule and alert state.
CREATE TABLE watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                   -- wallet | coin | token
  network TEXT NOT NULL,                -- 'cg' for listed coins, else onchain network id
  target TEXT NOT NULL,                 -- coin id or address
  label TEXT,                           -- symbol or user label
  rule TEXT NOT NULL DEFAULT '{}',      -- JSON Rule
  ref_price REAL,                       -- base for % moves, reset after each alert
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, kind, network, target)
);
CREATE INDEX watches_target ON watches (kind, network, target);

-- One row per distinct thing we poll, shared by all users who watch it.
CREATE TABLE targets (
  kind TEXT NOT NULL,
  network TEXT NOT NULL,
  target TEXT NOT NULL,
  label TEXT,
  last_seen TEXT,                       -- newest transfer or trade id already handled
  last_price REAL,
  pool TEXT,                            -- top pool address for whale trades
  next_check_at INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 0,  -- 1 when any watcher is premium
  PRIMARY KEY (kind, network, target)
);

-- Dedupe: the same event never reaches the same user twice.
CREATE TABLE sent (
  user_id INTEGER NOT NULL,
  event TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event)
);

CREATE TABLE payments (
  reference TEXT PRIMARY KEY,           -- Solana Pay reference public key
  user_id INTEGER NOT NULL,
  amount TEXT NOT NULL,                 -- USDC, decimal string
  status TEXT NOT NULL DEFAULT 'pending', -- pending | paid | expired
  signature TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);

CREATE TABLE scout_filters (
  user_id INTEGER PRIMARY KEY,
  preset TEXT NOT NULL                  -- careful | balanced | degen
);

CREATE TABLE api_usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE kv (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL
);
