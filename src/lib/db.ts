import Database from "better-sqlite3";
import { DB_PATH, ensureDirs } from "./paths";

type G = typeof globalThis & { __iuDb?: Database.Database | null };
const g = globalThis as G;

const MIGRATIONS: string[] = [
  `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE providers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    base_url TEXT NOT NULL,
    api_key_enc TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE businesses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    sector TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    instagram TEXT NOT NULL DEFAULT '',
    website TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    colors TEXT NOT NULL DEFAULT '[]',
    tone TEXT NOT NULL DEFAULT '',
    audience TEXT NOT NULL DEFAULT '',
    avoid TEXT NOT NULL DEFAULT '',
    logo_asset_id INTEGER,
    logo_position TEXT NOT NULL DEFAULT 'sag-ust',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    kind TEXT NOT NULL,
    file TEXT NOT NULL,
    original_name TEXT NOT NULL DEFAULT '',
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_assets_business ON assets(business_id, kind);
  CREATE TABLE jobs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'full',
    parent_id INTEGER,
    status TEXT NOT NULL DEFAULT 'queued',
    step TEXT NOT NULL DEFAULT '',
    content_type TEXT NOT NULL,
    aspect TEXT NOT NULL,
    logo_mode TEXT NOT NULL DEFAULT 'none',
    contact_mode TEXT NOT NULL DEFAULT 'none',
    logo_asset_id INTEGER,
    note TEXT NOT NULL DEFAULT '',
    revise_note TEXT NOT NULL DEFAULT '',
    asset_ids TEXT NOT NULL DEFAULT '[]',
    plan TEXT,
    caption TEXT NOT NULL DEFAULT '',
    hashtags TEXT NOT NULL DEFAULT '[]',
    output_file TEXT,
    raw_file TEXT,
    error TEXT,
    cost REAL NOT NULL DEFAULT 0,
    text_model TEXT NOT NULL DEFAULT '',
    image_model TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    finished_at TEXT
  );
  CREATE INDEX idx_jobs_business ON jobs(business_id, created_at);
  `,
  // v2
  `
  ALTER TABLE assets ADD COLUMN description TEXT NOT NULL DEFAULT '';
  ALTER TABLE assets ADD COLUMN analysis_status TEXT NOT NULL DEFAULT '';
  ALTER TABLE businesses ADD COLUMN font TEXT NOT NULL DEFAULT 'montserrat';
  ALTER TABLE jobs ADD COLUMN text_mode TEXT NOT NULL DEFAULT 'ai';
  ALTER TABLE jobs ADD COLUMN text_position TEXT NOT NULL DEFAULT 'ust';
  ALTER TABLE jobs ADD COLUMN rating INTEGER;
  ALTER TABLE jobs ADD COLUMN auto_approve INTEGER NOT NULL DEFAULT 1;
  `,
];

function migrate(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let i = current; i < MIGRATIONS.length; i++) {
    db.exec("BEGIN");
    try {
      db.exec(MIGRATIONS[i]);
      db.pragma(`user_version = ${i + 1}`);
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

function open(): Database.Database {
  ensureDirs();
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  // Jobs left running by a previous process can never finish.
  db.prepare(
    "UPDATE jobs SET status='failed', error='Sunucu yeniden başlatıldığı için iş yarıda kaldı.', finished_at=datetime('now') WHERE status IN ('queued','running')"
  ).run();
  db.prepare("UPDATE assets SET analysis_status='failed' WHERE analysis_status='pending'").run();
  return db;
}

export function getDb(): Database.Database {
  if (!g.__iuDb) g.__iuDb = open();
  return g.__iuDb;
}

export function closeDb() {
  if (g.__iuDb) {
    g.__iuDb.close();
    g.__iuDb = null;
  }
}
