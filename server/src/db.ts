import Database from 'better-sqlite3';
import { config } from './config.js';

export const db = new Database(config.dbFile);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const MIGRATIONS: string[] = [
  // 1 – initial schema
  `
  CREATE TABLE recipes (
    id           TEXT PRIMARY KEY,
    title        TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    image        TEXT,
    servings     REAL,
    servings_unit TEXT NOT NULL DEFAULT '',
    prep_minutes INTEGER,
    cook_minutes INTEGER,
    difficulty   TEXT NOT NULL DEFAULT '',
    cuisine      TEXT NOT NULL DEFAULT '',
    notes        TEXT NOT NULL DEFAULT '',
    source_name  TEXT NOT NULL DEFAULT '',
    source_url   TEXT NOT NULL DEFAULT '',
    rating       INTEGER NOT NULL DEFAULT 0,
    favorite     INTEGER NOT NULL DEFAULT 0,
    cooked_count INTEGER NOT NULL DEFAULT 0,
    last_cooked_at TEXT,
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
  );

  CREATE TABLE ingredients (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id  TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    group_name TEXT NOT NULL DEFAULT '',
    quantity   REAL,
    unit       TEXT NOT NULL DEFAULT '',
    name       TEXT NOT NULL,
    name_norm  TEXT NOT NULL,
    note       TEXT NOT NULL DEFAULT '',
    optional   INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX idx_ingredients_recipe ON ingredients(recipe_id);
  CREATE INDEX idx_ingredients_norm ON ingredients(name_norm);

  CREATE TABLE steps (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    recipe_id     TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    position      INTEGER NOT NULL,
    text          TEXT NOT NULL,
    timer_seconds INTEGER
  );
  CREATE INDEX idx_steps_recipe ON steps(recipe_id);

  CREATE TABLE tags (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE
  );

  CREATE TABLE recipe_tags (
    recipe_id TEXT NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
    tag_id    INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (recipe_id, tag_id)
  );

  CREATE TABLE recipe_search (
    recipe_id TEXT PRIMARY KEY REFERENCES recipes(id) ON DELETE CASCADE,
    haystack  TEXT NOT NULL
  );
  `,
];

function migrate(): void {
  const current = db.pragma('user_version', { simple: true }) as number;
  for (let version = current; version < MIGRATIONS.length; version += 1) {
    const sql = MIGRATIONS[version];
    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${version + 1}`);
    })();
  }
}

migrate();
