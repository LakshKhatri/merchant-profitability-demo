// Run locally through setup-database.ps1. Admin password arrives only over stdin.
import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, appendFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { fileURLToPath } from 'node:url';

const DATABASE = 'merchant_intelligence';
const ROLE = 'merchant_intelligence_app';
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
let admin;
let application;
try {
  let input = '';
  for await (const part of process.stdin) input += part;
  const credentials = JSON.parse(input.replace(/^\uFEFF/, ''));
  input = '';
  if (typeof credentials.password !== 'string' || !Number.isInteger(credentials.port) || credentials.port < 1 || credentials.port > 65535) throw new Error('INPUT');
  const config = { host: '127.0.0.1', port: credentials.port, user: 'postgres', password: credentials.password, database: 'postgres', connectionTimeoutMillis: 5000 };
  admin = new pg.Client(config);
  await admin.connect();
  const version = (await admin.query('SHOW server_version')).rows[0].server_version;
  let original = '';
  try { original = await readFile(envFile, 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const existing = parseEnv(original);
  for (const [key, expected] of Object.entries({ DB_HOST: '127.0.0.1', DB_PORT: String(credentials.port), DB_NAME: DATABASE, DB_USER: ROLE })) {
    if (existing[key] !== undefined && existing[key] !== expected) throw new Error('EXISTING_ENV_CONFLICT');
  }
  const roles = await admin.query('SELECT rolsuper, rolcreaterole, rolcreatedb, rolreplication, rolbypassrls, rolcanlogin FROM pg_roles WHERE rolname=$1', [ROLE]);
  const databases = await admin.query('SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname=$1', [DATABASE]);
  if (databases.rows[0] && databases.rows[0].owner !== ROLE) throw new Error('DATABASE_OWNER_CONFLICT');
  if (roles.rows[0]) {
    const role = roles.rows[0];
    if (role.rolsuper || role.rolcreaterole || role.rolcreatedb || role.rolreplication || role.rolbypassrls || !role.rolcanlogin) throw new Error('ROLE_PRIVILEGE_CONFLICT');
    if (!existing.DB_PASSWORD) throw new Error('EXISTING_ROLE_REQUIRES_EXISTING_ENV');
    const memberships = await admin.query('SELECT 1 FROM pg_auth_members m JOIN pg_roles r ON r.oid=m.member WHERE r.rolname=$1', [ROLE]);
    if (memberships.rowCount) throw new Error('ROLE_MEMBERSHIP_CONFLICT');
  }
  const appPassword = existing.DB_PASSWORD || randomBytes(32).toString('hex');
  // Persist only the application credential. Never store the administrator password.
  const settings = { PORT: '3086', DB_HOST: '127.0.0.1', DB_PORT: String(credentials.port), DB_NAME: DATABASE, DB_USER: ROLE, DB_PASSWORD: appPassword };
  let additions = '';
  for (const [key, value] of Object.entries(settings)) if (existing[key] === undefined) additions += `${key}=${value}\n`;
  if (!original) await writeFile(envFile, additions, { flag: original ? 'a' : 'wx' });
  else if (additions) await appendFile(envFile, `${original.endsWith('\n') ? '' : '\n'}${additions}`);
  if (!roles.rowCount) {
    // Generated password is hex only, never accepted from client SQL or printed.
    if (!/^[a-f0-9]{64}$/.test(appPassword)) throw new Error('NEW_ROLE_PASSWORD_FORMAT');
    await admin.query(`CREATE ROLE ${ROLE} LOGIN PASSWORD '${appPassword}' NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS`);
  }
  if (!databases.rowCount) await admin.query(`CREATE DATABASE ${DATABASE} OWNER ${ROLE}`);
  await admin.end(); admin = null;
  admin = new pg.Client({ ...config, database: DATABASE });
  await admin.connect();
  await admin.query(`REVOKE ALL ON DATABASE ${DATABASE} FROM PUBLIC`);
  await admin.query('REVOKE CREATE ON SCHEMA public FROM PUBLIC');
  await admin.query(`CREATE SCHEMA IF NOT EXISTS merchant_app AUTHORIZATION ${ROLE}`);
  application = new pg.Client({ ...config, user: ROLE, password: appPassword, database: DATABASE });
  await application.connect();
  await application.query('SELECT 1');
  console.log(`PostgreSQL server ${version}: dedicated database and restricted application login ready.`);
  console.log('Application credentials stored only in ignored backend/.env. Existing settings preserved.');
  console.log('Next: npm.cmd run db:migrate; npm.cmd run db:seed; npm.cmd run test:db');
} catch (error) {
  // Never log pg error messages, query text, config, or received stdin.
  const safe = ['INPUT', 'EXISTING_ENV_CONFLICT', 'DATABASE_OWNER_CONFLICT', 'ROLE_PRIVILEGE_CONFLICT', 'ROLE_MEMBERSHIP_CONFLICT', 'EXISTING_ROLE_REQUIRES_EXISTING_ENV', 'NEW_ROLE_PASSWORD_FORMAT'];
  const code = safe.includes(error.message) ? error.message : /^[A-Z0-9_]{2,40}$/.test(error.code || '') ? error.code : 'SETUP_FAILED';
  console.error(`Database setup failed (${code}). Existing credentials and unrelated databases/roles were not reset. Check local installation and supplied administrator credentials.`);
  process.exitCode = 1;
} finally {
  if (application) await application.end().catch(() => {});
  if (admin) await admin.end().catch(() => {});
}
