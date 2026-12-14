import { defineConfig } from 'prisma/config';

// Load backend/.env for the Prisma CLI (Node's built-in loader — no dotenv dependency).
// Real environments inject variables directly, so a missing file is fine.
try {
  process.loadEnvFile('.env');
} catch {
  /* no .env file */
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env['DATABASE_URL'] },
});
