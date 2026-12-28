import Database from "better-sqlite3";
import { BUILTIN_SECTORS } from "./sectorSeeds";
import { CONTENT_TYPES, guessProductType, LEGACY_WEAR, nearestAspect } from "./content";
import { DB_PATH, ensureDirs } from "./paths";

type G = typeof globalThis & { __iuDb?: Database.Database | null };
const g = globalThis as G;

const MIGRATIONS: (string | ((db: Database.Database) => void))[] = [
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
  // v9: per-business content-type examples + guides; "model" assets become shared mannequins
  `
  CREATE TABLE type_examples (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL,
    file TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_type_examples ON type_examples(business_id, content_type);
  CREATE TABLE type_guides (
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    content_type TEXT NOT NULL,
    guide TEXT NOT NULL DEFAULT '',
    guide_en TEXT NOT NULL DEFAULT '',
    text_position TEXT NOT NULL DEFAULT '',
    composition TEXT NOT NULL DEFAULT '',
    example_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (business_id, content_type)
  );
  ALTER TABLE jobs ADD COLUMN type_ref TEXT NOT NULL DEFAULT 'auto';
  `,
  (db: Database.Database) => {
    const rows = db
      .prepare("SELECT a.id, a.file, a.width, a.height, a.description, a.business_id, b.name AS bname FROM assets a JOIN businesses b ON b.id = a.business_id WHERE a.kind = 'model' ORDER BY a.business_id, a.id")
      .all() as { id: number; file: string; width: number; height: number; description: string; business_id: number; bname: string }[];
    const counter = new Map<number, number>();
    const insM = db.prepare("INSERT INTO mannequins (name, description, notes) VALUES (?, ?, ?)");
    const insI = db.prepare("INSERT INTO mannequin_images (mannequin_id, role, file, width, height) VALUES (?, 'full', ?, ?, ?)");
    const setJobs = db.prepare(
      "UPDATE jobs SET mannequin_id = ? WHERE mannequin_id IS NULL AND EXISTS (SELECT 1 FROM json_each(jobs.asset_ids) WHERE value = ?)"
    );
    for (const r of rows) {
      const n = (counter.get(r.business_id) ?? 0) + 1;
      counter.set(r.business_id, n);
      const mid = Number(insM.run(`${r.bname} – Model ${n}`, r.description ?? "", "v9 güncellemesinde işletmenin model görselinden taşındı.").lastInsertRowid);
      insI.run(mid, r.file, r.width, r.height);
      setJobs.run(mid, r.id);
    }
    db.prepare("DELETE FROM assets WHERE kind = 'model'").run();
  },
  // v10: product type + type-specific use
  (db: Database.Database) => {
    db.exec("ALTER TABLE assets ADD COLUMN product_type TEXT NOT NULL DEFAULT ''");
    const rows = db.prepare("SELECT id, wear_mode, description, original_name FROM assets WHERE kind = 'product'").all() as {
      id: number;
      wear_mode: string;
      description: string;
      original_name: string;
    }[];
    const upd = db.prepare("UPDATE assets SET product_type = ?, wear_mode = ? WHERE id = ?");
    for (const r of rows) {
      const legacy = LEGACY_WEAR[r.wear_mode];
      if (legacy) upd.run(legacy[0], legacy[1], r.id);
      else upd.run(guessProductType(`${r.description} ${r.original_name}`), "auto", r.id);
    }
  },
  // v11: shared garment patterns (cut/shape templates for fabrics)
  `
  CREATE TABLE patterns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'other',
    description TEXT NOT NULL DEFAULT '',
    file TEXT NOT NULL,
    width INTEGER NOT NULL DEFAULT 0,
    height INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE assets ADD COLUMN default_pattern_id INTEGER;
  `,
  // v12: saved formats (locked presets + text rules + fidelity)
  `
  CREATE TABLE formats (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    settings TEXT NOT NULL DEFAULT '{}',
    text_rules TEXT NOT NULL DEFAULT '{}',
    fidelity TEXT NOT NULL DEFAULT 'guided',
    strict_retry INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  ALTER TABLE jobs ADD COLUMN format_id INTEGER;
  ALTER TABLE jobs ADD COLUMN fidelity TEXT NOT NULL DEFAULT 'guided';
  ALTER TABLE jobs ADD COLUMN text_rules TEXT NOT NULL DEFAULT '{}';
  ALTER TABLE jobs ADD COLUMN strict_retry INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE jobs ADD COLUMN strict_retries INTEGER NOT NULL DEFAULT 0;
  `,
  // v13: a format IS an example post. Old setting-preset formats are dropped; type examples become formats.
  (db: Database.Database) => {
    db.exec(`
      DROP TABLE formats;
      CREATE TABLE formats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        file TEXT NOT NULL,
        width INTEGER NOT NULL DEFAULT 0,
        height INTEGER NOT NULL DEFAULT 0,
        content_type TEXT NOT NULL DEFAULT 'tanitim',
        aspect TEXT NOT NULL DEFAULT '3:4',
        composition TEXT NOT NULL DEFAULT 'auto',
        text_position TEXT NOT NULL DEFAULT 'ust',
        summary TEXT NOT NULL DEFAULT '',
        summary_en TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      UPDATE jobs SET format_id = NULL WHERE format_id IS NOT NULL;
    `);
    const ex = db
      .prepare(
        `SELECT e.business_id, e.content_type, e.file, e.width, e.height, g.guide, g.guide_en, g.text_position, g.composition
         FROM type_examples e LEFT JOIN type_guides g ON g.business_id = e.business_id AND g.content_type = e.content_type
         ORDER BY e.business_id, e.content_type, e.id`
      )
      .all() as { business_id: number; content_type: string; file: string; width: number; height: number; guide: string | null; guide_en: string | null; text_position: string | null; composition: string | null }[];
    const ins = db.prepare(
      "INSERT INTO formats (business_id, name, file, width, height, content_type, aspect, composition, text_position, summary, summary_en, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    const n = new Map<string, number>();
    for (const e of ex) {
      const k = `${e.business_id}:${e.content_type}`;
      n.set(k, (n.get(k) ?? 0) + 1);
      const label = CONTENT_TYPES.find((c) => c.id === e.content_type)?.label.split(" /")[0] ?? "Format";
      ins.run(
        e.business_id,
        `${label} ${n.get(k)}`,
        e.file,
        e.width,
        e.height,
        e.content_type,
        nearestAspect(e.width, e.height),
        e.composition || "auto",
        e.text_position || "ust",
        e.guide ?? "",
        e.guide_en ?? "",
        e.guide ? "done" : ""
      );
    }
    db.exec("DELETE FROM type_examples; DELETE FROM type_guides;");
  },
  // v14: "full design" formats – the image model rebuilds the whole ad (texts, icons, button) like the example
  `
  ALTER TABLE formats ADD COLUMN full_design INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE jobs ADD COLUMN full_design INTEGER NOT NULL DEFAULT 0;
  `,
  // v15: "Manken yarat" – mannequins generated from a spec (four reference sheets)
  `
  ALTER TABLE mannequins ADD COLUMN spec TEXT NOT NULL DEFAULT '';
  ALTER TABLE mannequins ADD COLUMN status TEXT NOT NULL DEFAULT '';
  ALTER TABLE mannequins ADD COLUMN step TEXT NOT NULL DEFAULT '';
  ALTER TABLE mannequins ADD COLUMN error TEXT NOT NULL DEFAULT '';
  `,
  // v16: full-design formats can be drawn by the system (text panel) instead of the image model
  `
  ALTER TABLE formats ADD COLUMN design_mode TEXT NOT NULL DEFAULT 'ai';
  ALTER TABLE formats ADD COLUMN panel_side TEXT NOT NULL DEFAULT 'sol';
  `,
  // v17: sector templates + per-business sections
  (db) => {
    db.exec(`
      CREATE TABLE sectors (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        use_mannequin INTEGER NOT NULL DEFAULT 0,
        use_patterns INTEGER NOT NULL DEFAULT 0,
        categories TEXT NOT NULL DEFAULT '[]',
        guide_tr TEXT NOT NULL DEFAULT '',
        guide_en TEXT NOT NULL DEFAULT '',
        builtin INTEGER NOT NULL DEFAULT 0,
        sort INTEGER NOT NULL DEFAULT 100
      );
      ALTER TABLE businesses ADD COLUMN sector_id TEXT NOT NULL DEFAULT 'tekstil';
      ALTER TABLE businesses ADD COLUMN use_mannequin INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE businesses ADD COLUMN use_patterns INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE assets ADD COLUMN category TEXT NOT NULL DEFAULT '';
    `);
    const ins = db.prepare(
      "INSERT INTO sectors (id, name, use_mannequin, use_patterns, categories, guide_tr, guide_en, builtin, sort) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)"
    );
    BUILTIN_SECTORS.forEach((s, i) =>
      ins.run(s.id, s.name, s.use_mannequin, s.use_patterns, JSON.stringify(s.categories), s.guide_tr, s.guide_en, (i + 1) * 10)
    );
  },
];

function migrate(db: Database.Database) {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (let i = current; i < MIGRATIONS.length; i++) {
    db.exec("BEGIN");
    try {
      const m = MIGRATIONS[i];
      if (typeof m === "string") db.exec(m);
      else m(db);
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
  try {
    db.prepare("UPDATE mannequins SET status='failed', error='Sunucu yeniden başlatıldığı için oluşturma yarıda kaldı.' WHERE status='creating'").run();
    db.prepare("UPDATE formats SET status='failed' WHERE status='pending'").run();
  } catch {
    /* older schema during migration */
  }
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
