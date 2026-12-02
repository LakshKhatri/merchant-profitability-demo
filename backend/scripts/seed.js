import { database } from '../src/db/database.js';
import { seed } from '../src/db/seed.js';
try { console.log('Seed completed (existing rows preserved):', await seed(database)); }
catch { console.error('Seed failed and transaction was rolled back. Check connectivity and run migrations first. Credentials were not logged.'); process.exitCode = 1; }
finally { await database.close(); }
