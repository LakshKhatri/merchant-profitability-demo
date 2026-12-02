import { database, databaseConfig } from '../src/db/database.js';
import { prepareDemo } from '../src/db/prepareDemo.js';

try {
  if (process.env.NODE_ENV !== 'production' || process.env.DB_MODE !== 'hosted-demo') throw new Error('Hosted demo settings required');
  databaseConfig(process.env);
  await prepareDemo(database);
  console.log('Hosted demo ready: original 12 October 2026 merchants verified. CSV saves are disabled.');
} catch {
  console.error('Hosted demo preparation failed. Check the separate hosted database, permissions and migrations. Existing records were not overwritten; credentials were not logged.');
  process.exitCode = 1;
} finally {
  await database.close();
}
