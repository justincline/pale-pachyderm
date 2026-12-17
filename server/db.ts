import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { STARTER_CATEGORIES } from '../shared/categories';
import { DEFAULT_SETTINGS } from '../shared/types';

export function openDb(path: string): DatabaseSync {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS event(id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT, settings_json TEXT, status TEXT, created_at TEXT, theme TEXT NOT NULL DEFAULT 'evergreen');
    CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY, name TEXT, turn_position INTEGER);
    CREATE TABLE IF NOT EXISTS categories(id TEXT PRIMARY KEY, name TEXT, icon TEXT, sort INTEGER);
    CREATE TABLE IF NOT EXISTS gifts(id TEXT PRIMARY KEY, number INTEGER);
    CREATE TABLE IF NOT EXISTS gift_overrides(gift_id TEXT PRIMARY KEY, name TEXT, category_id TEXT);
    CREATE TABLE IF NOT EXISTS actions(seq INTEGER PRIMARY KEY AUTOINCREMENT, payload_json TEXT, created_at TEXT);
  `);
  // Databases created before themes existed lack the column.
  if (!db.prepare("SELECT 1 FROM pragma_table_info('event') WHERE name = 'theme'").get()) {
    db.exec("ALTER TABLE event ADD COLUMN theme TEXT NOT NULL DEFAULT 'evergreen'");
  }
  // Themes were first named after holidays.
  db.exec("UPDATE event SET theme = CASE theme WHEN 'christmas' THEN 'evergreen' WHEN 'hanukkah' THEN 'frost' ELSE theme END");
  // The final round was first an on/off switch.
  db.exec(`UPDATE event SET settings_json = json_remove(
      json_set(settings_json, '$.finalRound', CASE WHEN json_extract(settings_json, '$.redemptionRound') THEN 'once' ELSE 'off' END),
      '$.redemptionRound')
    WHERE json_type(settings_json, '$.redemptionRound') IS NOT NULL`);
  if (!db.prepare('SELECT 1 FROM event').get()) seed(db);
  return db;
}

export function seed(db: DatabaseSync) {
  db.prepare("INSERT INTO event(id, name, settings_json, status, created_at, theme) VALUES (1, ?, ?, ?, ?, 'evergreen')").run(
    'Pale Pachyderm', JSON.stringify(DEFAULT_SETTINGS), 'setup', new Date().toISOString(),
  );
  const insert = db.prepare('INSERT INTO categories VALUES (?, ?, ?, ?)');
  STARTER_CATEGORIES.forEach(({ icon, name }, i) => insert.run(`c${i + 1}`, name, icon, i));
}

/** Runs fn atomically. */
export function transaction(db: DatabaseSync, fn: () => void) {
  db.exec('BEGIN');
  try {
    fn();
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
