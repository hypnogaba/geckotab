-- GeckoTab release 2: portfolio, NFT collections, abuse limits.

-- Per-user lookup counters (src/limits.ts).
ALTER TABLE users ADD COLUMN lookup_min INTEGER;
ALTER TABLE users ADD COLUMN lookup_min_n INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN lookup_day TEXT;
ALTER TABLE users ADD COLUMN lookup_day_n INTEGER NOT NULL DEFAULT 0;

-- A wallet the user owns counts in the portfolio; min_usd hides small transfers.
ALTER TABLE watches ADD COLUMN mine INTEGER NOT NULL DEFAULT 0;
ALTER TABLE watches ADD COLUMN min_usd REAL;

-- Next balance snapshot of a wallet that is someone's portfolio wallet.
ALTER TABLE targets ADD COLUMN snap_at INTEGER NOT NULL DEFAULT 0;

-- Last balance snapshot of a portfolio wallet, shared by everyone who owns or added it.
CREATE TABLE wallet_holdings (
  network TEXT NOT NULL,
  wallet TEXT NOT NULL,
  asset TEXT NOT NULL,                  -- token address on that network
  symbol TEXT NOT NULL,
  amount REAL NOT NULL,
  price REAL,
  change24h REAL,
  PRIMARY KEY (network, wallet, asset)
);

-- Coins, tokens and NFT collections the user typed in by hand.
CREATE TABLE manual_holdings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                   -- coin | token | nft
  network TEXT NOT NULL,                -- 'cg' for coins, onchain network for tokens, 'nft' for collections
  asset TEXT NOT NULL,                  -- coin id, token address or NFT collection id
  symbol TEXT NOT NULL,
  amount REAL NOT NULL,
  avg_price REAL,                       -- optional average buy price in USD, for P&L
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, kind, network, asset)
);

-- Latest price of anything a portfolio holds. NFT price is the floor in USD.
CREATE TABLE asset_prices (
  network TEXT NOT NULL,
  asset TEXT NOT NULL,
  price REAL,
  change24h REAL,
  at INTEGER NOT NULL,
  PRIMARY KEY (network, asset)
);

-- Portfolio alert settings and state (src/portfolio.ts).
CREATE TABLE portfolio (
  user_id INTEGER PRIMARY KEY,
  tz INTEGER NOT NULL DEFAULT 0,        -- minutes from UTC
  digest_hour INTEGER,                  -- local hour of the daily summary, NULL = off
  move_pct REAL,                        -- move alert threshold, NULL = off
  idx REAL NOT NULL DEFAULT 1,          -- price-only index of the portfolio
  ref_idx REAL NOT NULL DEFAULT 1,      -- idx at the last move alert
  nav REAL,                             -- portfolio value at the last step
  sig TEXT,                             -- holdings signature at the last step
  last_digest TEXT,                     -- local date of the last summary
  next_at INTEGER NOT NULL DEFAULT 0    -- next evaluation time
);
