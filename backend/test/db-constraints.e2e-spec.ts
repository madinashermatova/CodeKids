import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/database/prisma.service';
import { validateEnv } from '../src/config/env.validation';

// Runs against the real local database. Every case runs inside a transaction that is always
// rolled back, so nothing is left behind (the append-only AuditLog could not be cleaned up).
const HASH = '$argon2id$v=19$m=19456,t=2,p=1$c2FsdHNhbHQ$aGFzaGhhc2hoYXNoaGFzaA';
class Rollback extends Error {}

describe('identity schema constraints (real DB)', () => {
  let prisma: PrismaService;

  beforeAll(() => {
    // Jest gives each test file its own copy of process.env, so read backend/.env explicitly.
    let fromFile: Record<string, string> = {};
    try {
      fromFile = parseEnv(readFileSync('.env', 'utf8')) as Record<string, string>;
    } catch {
      /* no .env: rely on the environment */
    }
    const env = validateEnv({ ...fromFile, ...process.env });
    prisma = new PrismaService({ getOrThrow: () => env.DATABASE_URL } as unknown as ConfigService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  /** Runs `fn` in a transaction and always rolls it back. Returns fn's error, if any. */
  async function inRollback(fn: (tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0]) => Promise<void>) {
    try {
      await prisma.$transaction(async (tx) => {
        await fn(tx);
        throw new Rollback();
      });
    } catch (e) {
      if (!(e instanceof Rollback)) throw e;
    }
  }

  it('database is reachable and migrated', async () => {
    expect(await prisma.isHealthy()).toBe(true);
    const tables = await prisma.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`;
    expect(tables.map((t) => t.table_name)).toEqual(
      expect.arrayContaining(['User', 'StudentProfile', 'Session', 'AuditLog']),
    );
  });

  it('allows only one SUPER_ADMIN', async () => {
    await expect(
      inRollback(async (tx) => {
        await tx.user.create({ data: { username: 'zz_admin_a', passwordHash: HASH, role: 'SUPER_ADMIN' } });
        await tx.user.create({ data: { username: 'zz_admin_b', passwordHash: HASH, role: 'SUPER_ADMIN' } });
      }),
    ).rejects.toThrow();
  });

  it('usernames are unique case-insensitively', async () => {
    await expect(
      inRollback(async (tx) => {
        await tx.user.create({ data: { username: 'zz_Aziza', passwordHash: HASH, role: 'STUDENT' } });
        await tx.user.create({ data: { username: 'ZZ_aziza', passwordHash: HASH, role: 'STUDENT' } });
      }),
    ).rejects.toThrow();
  });

  it('rejects a non-argon2id password hash and invalid usernames', async () => {
    await expect(
      inRollback(async (tx) => {
        await tx.user.create({ data: { username: 'zz_plain', passwordHash: 'secret123', role: 'STUDENT' } });
      }),
    ).rejects.toThrow();
    await expect(
      inRollback(async (tx) => {
        await tx.user.create({ data: { username: 'a b@c.com', passwordHash: HASH, role: 'STUDENT' } });
      }),
    ).rejects.toThrow();
  });

  it('accepts a valid student with profile and generates UUID v7 ids', async () => {
    await inRollback(async (tx) => {
      const u = await tx.user.create({
        data: {
          username: 'zz_student',
          passwordHash: HASH,
          role: 'STUDENT',
          studentProfile: { create: { firstName: 'Test', lastName: 'Student', publicDisplayName: 'Test S.' } },
        },
        include: { studentProfile: true },
      });
      expect(u.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/);
      expect(u.studentProfile?.locale).toBe('uz');
    });
  });

  it('audit log rows cannot be updated or deleted', async () => {
    await expect(
      inRollback(async (tx) => {
        const row = await tx.auditLog.create({ data: { action: 'TEST', entityType: 'test' } });
        await tx.auditLog.update({ where: { id: row.id }, data: { action: 'CHANGED' } });
      }),
    ).rejects.toThrow(/append-only/);
    await expect(
      inRollback(async (tx) => {
        const row = await tx.auditLog.create({ data: { action: 'TEST', entityType: 'test' } });
        await tx.auditLog.delete({ where: { id: row.id } });
      }),
    ).rejects.toThrow(/append-only/);
  });

  it('left no test rows behind', async () => {
    expect(await prisma.user.count({ where: { username: { startsWith: 'zz_' } } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: 'TEST' } })).toBe(0);
  });
});
