import { readdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

export async function migrate(database) {
  const folder = new URL('../../migrations/', import.meta.url);
  const files = (await readdir(folder)).filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort();
  return database.withClient(async (client) => {
    await client.query('BEGIN');
    try {
      await client.query('SELECT pg_advisory_xact_lock(1347242241)');
      await client.query(`CREATE SCHEMA IF NOT EXISTS ${database.identifier}`);
      await client.query(`SET LOCAL search_path TO ${database.identifier}, pg_catalog`);
      await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
      const applied = [];
      for (const file of files) {
        const sql = await readFile(new URL(file, folder), 'utf8');
        const checksum = createHash('sha256').update(sql).digest('hex');
        const previous = await client.query('SELECT checksum FROM schema_migrations WHERE version=$1', [file]);
        if (previous.rowCount) {
          if (previous.rows[0].checksum !== checksum) throw new Error('Applied migration checksum changed. Add a new migration instead.');
          continue;
        }
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations(version,checksum) VALUES ($1,$2)', [file, checksum]);
        applied.push(file);
      }
      await client.query('COMMIT');
      return applied;
    } catch (error) { await client.query('ROLLBACK'); throw error; }
  });
}
