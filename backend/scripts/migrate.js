import { database } from '../src/db/database.js';
import { migrate } from '../src/db/migrate.js';
try { console.log('Applied migrations:', (await migrate(database)).join(', ') || 'none (already current)'); }
catch { console.error('Migration failed. Check database setup, connectivity, privileges and migration checksums. Credentials were not logged.'); process.exitCode = 1; }
finally { await database.close(); }
