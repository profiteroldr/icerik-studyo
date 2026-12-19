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
  // v3
  `
  CREATE TABLE model_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    text_provider_id INTEGER REFERENCES providers(id) ON DELETE SET NULL,
    text_model TEXT NOT NULL DEFAULT '',
    image_provider_id INTEGER REFERENCES providers(id) ON DELETE SET NULL,
    image_model TEXT NOT NULL DEFAULT '',
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE providers ADD COLUMN last_text_model TEXT NOT NULL DEFAULT '';
  ALTER TABLE providers ADD COLUMN last_image_model TEXT NOT NULL DEFAULT '';
  ALTER TABLE jobs ADD COLUMN profile_id INTEGER;
  ALTER TABLE jobs ADD COLUMN profile_name TEXT NOT NULL DEFAULT '';
  ALTER TABLE businesses ADD COLUMN defaults TEXT NOT NULL DEFAULT '{}';
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  INSERT INTO model_profiles (name, text_provider_id, text_model, image_provider_id, image_model, is_default)
    SELECT 'Varsayılan',
      (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'model.text.provider' AND CAST(value AS INTEGER) IN (SELECT id FROM providers)),
      COALESCE((SELECT value FROM settings WHERE key = 'model.text.id'), ''),
      (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'model.image.provider' AND CAST(value AS INTEGER) IN (SELECT id FROM providers)),
      COALESCE((SELECT value FROM settings WHERE key = 'model.image.id'), ''),
      1
    WHERE EXISTS (SELECT 1 FROM settings WHERE key IN ('model.text.id', 'model.image.id'));
  UPDATE providers SET last_text_model = (SELECT value FROM settings WHERE key = 'model.text.id')
    WHERE id = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'model.text.provider')
      AND EXISTS (SELECT 1 FROM settings WHERE key = 'model.text.id');
  UPDATE providers SET last_image_model = (SELECT value FROM settings WHERE key = 'model.image.id')
    WHERE id = (SELECT CAST(value AS INTEGER) FROM settings WHERE key = 'model.image.provider')
      AND EXISTS (SELECT 1 FROM settings WHERE key = 'model.image.id');
  UPDATE jobs SET profile_name = 'Varsayılan';
  `,
  // v4
  `
  ALTER TABLE businesses ADD COLUMN style_summary TEXT NOT NULL DEFAULT '';
  ALTER TABLE assets ADD COLUMN warning TEXT NOT NULL DEFAULT '';
  ALTER TABLE jobs ADD COLUMN composition TEXT NOT NULL DEFAULT 'auto';
  ALTER TABLE jobs ADD COLUMN feedback_reasons TEXT NOT NULL DEFAULT '[]';
  ALTER TABLE jobs ADD COLUMN qc TEXT;
  ALTER TABLE jobs ADD COLUMN series_id TEXT;
  ALTER TABLE jobs ADD COLUMN series_index INTEGER;
  ALTER TABLE jobs ADD COLUMN extra_story INTEGER NOT NULL DEFAULT 0;
  CREATE INDEX idx_jobs_series ON jobs(series_id);
  `,
  // v5
  `
  ALTER TABLE jobs ADD COLUMN plan_source TEXT NOT NULL DEFAULT 'ai';
  ALTER TABLE jobs ADD COLUMN ref_job_id INTEGER;
  `,
  // v6
  `
  ALTER TABLE jobs ADD COLUMN extras TEXT NOT NULL DEFAULT '{}';
  ALTER TABLE assets ADD COLUMN source_url TEXT NOT NULL DEFAULT '';
  ALTER TABLE assets ADD COLUMN base_description TEXT NOT NULL DEFAULT '';
  `,
  // v7: every AI call is logged with tokens and cost
  `
  CREATE TABLE usage_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER,
    job_id INTEGER,
    kind TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT '',
    model TEXT NOT NULL DEFAULT '',
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    cost REAL NOT NULL DEFAULT 0,
    legacy INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_usage_business ON usage_log(business_id, created_at);
  CREATE INDEX idx_usage_created ON usage_log(created_at);
  INSERT INTO usage_log (business_id, job_id, kind, model, cost, legacy, created_at)
    SELECT business_id, id, 'eski', COALESCE(NULLIF(image_model, ''), text_model), cost, 1, created_at FROM jobs WHERE cost > 0;
  INSERT INTO usage_log (business_id, kind, cost, legacy, created_at)
    SELECT NULL, 'analysis', CAST(value AS REAL), 1, COALESCE((SELECT MIN(created_at) FROM jobs), datetime('now'))
    FROM settings WHERE key = 'cost.analysis' AND CAST(value AS REAL) > 0;
  `,
  // v8: shared mannequins + how products are presented on them
  `
  CREATE TABLE mannequins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE mannequin_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    mannequin_id INTEGER NOT NULL REFERENCES mannequins(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'other',
    file TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE assets ADD COLUMN wear_mode TEXT NOT NULL DEFAULT 'auto';
  ALTER TABLE jobs ADD COLUMN mannequin_id INTEGER;
  ALTER TABLE jobs ADD COLUMN styling TEXT NOT NULL DEFAULT '{}';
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
