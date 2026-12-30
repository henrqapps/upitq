-- UpItQ Cloudflare migration (additive / non-destructive)
-- Safe to run on the existing D1 database. Does NOT alter or delete legacy "posts".
-- Supabase data must be exported and imported only after ownership is mapped.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS upitq_users (
  google_sub TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS upitq_posts (
  id TEXT PRIMARY KEY,
  google_sub TEXT NOT NULL,
  title TEXT NOT NULL,
  file_name TEXT NOT NULL,
  networks_json TEXT NOT NULL DEFAULT '[]',
  caption TEXT NOT NULL DEFAULT '',
  scheduled_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  youtube_video_id TEXT,
  source TEXT NOT NULL DEFAULT 'cloudflare',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  FOREIGN KEY (google_sub) REFERENCES upitq_users(google_sub) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_upitq_posts_owner_created
  ON upitq_posts(google_sub, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_upitq_posts_owner_schedule
  ON upitq_posts(google_sub, scheduled_at);

-- Legacy table "posts" from migrations/0001_create_posts.sql remains untouched.
