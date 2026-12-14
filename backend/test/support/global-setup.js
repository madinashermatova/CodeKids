// Jest globalSetup for e2e tests: run against a SEPARATE database "<dev db>_test".
// Creates it if missing and applies migrations. The dev database is never touched by HTTP tests.
// Override with TEST_DATABASE_URL. Credentials are never printed.
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { parseEnv } = require('node:util');
const { Client } = require('pg');

module.exports = async function globalSetup() {
  const backendDir = path.resolve(__dirname, '..', '..');
  let fromFile = {};
  try {
    fromFile = parseEnv(readFileSync(path.join(backendDir, '.env'), 'utf8'));
  } catch {
    /* rely on the environment */
  }
  const env = { ...fromFile, ...process.env };

  let testUrl = env.TEST_DATABASE_URL;
  if (!testUrl) {
    if (!env.DATABASE_URL) throw new Error('e2e tests need DATABASE_URL or TEST_DATABASE_URL');
    const u = new URL(env.DATABASE_URL);
    u.pathname = `${u.pathname.replace(/^\//, '')}_test`;
    testUrl = u.toString();
  }
  const testDb = decodeURIComponent(new URL(testUrl).pathname.replace(/^\//, ''));
  if (!/^[A-Za-z0-9_]+_test$/.test(testDb)) {
    throw new Error('Refusing to run e2e tests: the test database name must end with "_test".');
  }

  // Create the test database from a connection to the server's maintenance database.
  const admin = new URL(testUrl);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [testDb]);
    if (exists.rowCount === 0) await client.query(`CREATE DATABASE "${testDb}"`);
  } finally {
    await client.end();
  }

  execFileSync(process.execPath, [require.resolve('prisma/build/index.js'), 'migrate', 'deploy'], {
    cwd: backendDir,
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: 'ignore',
  });

  process.env.DATABASE_URL = testUrl;
  process.env.NODE_ENV = 'test';
};
