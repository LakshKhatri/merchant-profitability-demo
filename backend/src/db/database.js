import pg from 'pg';

export class DatabaseUnavailableError extends Error {
  constructor() { super('Database unavailable or not initialized. Check PostgreSQL, backend database settings, and run migrations.'); this.name = 'DatabaseUnavailableError'; }
}
export function schemaIdentifier(schema) {
  if (schema !== 'merchant_app' && !/^mpi_test_[a-f0-9]{32}$/.test(schema)) throw new Error('Unsupported database schema.');
  return `"${schema}"`;
}
export function databaseConfig(env = process.env) {
  const port = Number(env.DB_PORT || 5432);
  const hosted = env.DB_MODE === 'hosted-demo';
  if (env.DB_MODE && !['local', 'hosted-demo'].includes(env.DB_MODE)) throw new DatabaseUnavailableError();
  if (env.NODE_ENV === 'production' && !hosted) throw new DatabaseUnavailableError();
  const database = hosted ? 'merchant_intelligence_demo' : 'merchant_intelligence';
  const user = hosted ? 'merchant_intelligence_demo' : 'merchant_intelligence_app';
  if (env.DB_NAME && env.DB_NAME !== database) throw new DatabaseUnavailableError();
  if (env.DB_USER && env.DB_USER !== user) throw new DatabaseUnavailableError();
  // A hosted demo cannot accidentally connect to the student's local database.
  if (hosted && !/^dpg-[a-z0-9-]+(?:\.[a-z0-9-]+\.render\.com)?$/.test(env.DB_HOST || '')) throw new DatabaseUnavailableError();
  let ssl;
  if (hosted) {
    if (env.DB_SSL === 'render-internal' && /^dpg-[a-z0-9-]+$/.test(env.DB_HOST)) {
      // Render's private-network TLS uses a self-signed certificate.
      ssl = { rejectUnauthorized: false };
    } else if (env.DB_SSL === 'verify-full' && env.DB_HOST.endsWith('.render.com')) {
      ssl = { rejectUnauthorized: true };
    } else throw new DatabaseUnavailableError();
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !env.DB_PASSWORD || env.DB_PASSWORD === 'REPLACE_WITH_LOCAL_PASSWORD') throw new DatabaseUnavailableError();
  return {
    host: env.DB_HOST || '127.0.0.1', port,
    database, user, password: env.DB_PASSWORD,
    ...(ssl ? { ssl } : {}),
    max: 5, connectionTimeoutMillis: 2000, idleTimeoutMillis: 10000,
    query_timeout: 5000, statement_timeout: 5000,
    application_name: 'merchant-profitability-intelligence',
  };
}
export function createDatabase({ env = process.env, schema = 'merchant_app' } = {}) {
  const identifier = schemaIdentifier(schema);
  let pool;
  let closed = false;
  async function withClient(run) {
    if (closed) throw new DatabaseUnavailableError();
    if (!pool) {
      pool = new pg.Pool(databaseConfig(env));
      // Do not log database error objects: they can contain query or connection details.
      pool.on('error', () => console.error('An idle database connection was lost.'));
    }
    const client = await pool.connect();
    try {
      const { rows: [role] } = await client.query(`SELECT current_database() AS database, current_user AS username,
        r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolreplication, r.rolbypassrls,
        EXISTS (SELECT 1 FROM pg_auth_members WHERE member=r.oid) AS has_memberships
        FROM pg_roles r WHERE r.rolname=current_user`);
      const hosted = env.DB_MODE === 'hosted-demo';
      if (role.database !== (hosted ? 'merchant_intelligence_demo' : 'merchant_intelligence') ||
          role.username !== (hosted ? 'merchant_intelligence_demo' : 'merchant_intelligence_app') ||
          role.rolsuper || role.rolreplication || role.rolbypassrls ||
          (!hosted && (role.rolcreatedb || role.rolcreaterole || role.has_memberships))) throw new DatabaseUnavailableError();
      return await run(client);
    } finally { client.release(); }
  }
  return {
    schema, identifier, withClient,
    query: (text, values) => withClient((client) => client.query(text, values)),
    async close() { closed = true; if (pool) await pool.end(); },
  };
}
export const database = createDatabase();
