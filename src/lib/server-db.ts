import { createDatabase, type SqliteDatabase } from '@db/database';

let db: SqliteDatabase | null = null;

export function getServerDatabase(): SqliteDatabase {
  if (!db) db = createDatabase(process.env.SQLITE_PATH ?? './data/consensus-watch.sqlite');
  return db;
}
