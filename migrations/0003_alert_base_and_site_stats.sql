-- Move alert base time, the one-time time zone question, and site visit counters.

ALTER TABLE portfolio ADD COLUMN ref_at INTEGER;                -- when ref_idx was set (unix ms); NULL = set before this migration
ALTER TABLE portfolio ADD COLUMN tz_asked INTEGER NOT NULL DEFAULT 0;  -- 1 once the bot asked for the time zone
UPDATE portfolio SET tz_asked = 1 WHERE tz != 0;               -- already set by hand or by language

-- Daily site counters (UTC day). kind: views | visitors | page (key = path) | ref (key = referrer host).
CREATE TABLE site_hits (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  key TEXT NOT NULL DEFAULT '',
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, key)
);

-- Who was already counted today: a salted hash, never the IP. Rows older than 2 days are deleted.
CREATE TABLE site_visitors (
  day TEXT NOT NULL,
  vid TEXT NOT NULL,
  PRIMARY KEY (day, vid)
);
