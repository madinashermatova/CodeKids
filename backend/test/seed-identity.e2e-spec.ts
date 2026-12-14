import { PasswordHasher } from '../src/auth/password-hasher';
import { SeedConfig } from '../src/database/seed/seed-config';
import { SeedConflictError, seedIdentity } from '../src/database/seed/seed-identity';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, emptyIdentityTables, inRollback, resetTestDatabase } from './support/test-db';

const CONFIG: SeedConfig = {
  nodeEnv: 'development',
  admin: { username: 'zz_admin', password: 'correct-horse-staple' },
  demoStudent: { username: 'zz_demo', password: 'river-blue-42' },
};

describe('identity seed (real DB, rolled back)', () => {
  const hasher = new PasswordHasher();
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createTestPrisma();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });

  // Start every case from an empty _test database: rows left by other suites (e.g. audit
  // entries that reference users) must not decide the outcome.
  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  it('creates the admin and a labelled demo student with argon2id hashes', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      const report = await seedIdentity(tx, CONFIG, hasher);
      expect(report).toEqual({ admin: 'created', demoStudent: 'created' });

      const admin = await tx.user.findUniqueOrThrow({ where: { username: 'zz_admin' } });
      expect(admin.role).toBe('SUPER_ADMIN');
      expect(await hasher.verify(admin.passwordHash, CONFIG.admin.password)).toBe(true);

      const demo = await tx.user.findUniqueOrThrow({
        where: { username: 'zz_demo' },
        include: { studentProfile: true },
      });
      expect(demo.role).toBe('STUDENT');
      expect(demo.studentProfile?.publicDisplayName).toBe('Demo Student');
      expect(demo.studentProfile?.avatarConfig).toMatchObject({ demo: true });

      const actions = (await tx.auditLog.findMany({ where: { entityId: { in: [admin.id, demo.id] } } })).map(
        (a) => a.action,
      );
      expect(actions.sort()).toEqual(['SEED_ADMIN_CREATED', 'SEED_DEMO_STUDENT_CREATED']);
    });
  });

  it('is idempotent and never overwrites an existing password', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      await seedIdentity(tx, CONFIG, hasher);
      const before = await tx.user.findUniqueOrThrow({ where: { username: 'zz_admin' } });

      const again = await seedIdentity(
        tx,
        { ...CONFIG, admin: { username: 'ZZ_ADMIN', password: 'a-different-password' } },
        hasher,
      );
      expect(again).toEqual({ admin: 'unchanged', demoStudent: 'unchanged' });
      const after = await tx.user.findUniqueOrThrow({ where: { username: 'zz_admin' } });
      expect(after.passwordHash).toBe(before.passwordHash);
      expect(await tx.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1);
    });
  });

  it('refuses to create a second, differently named admin', async () => {
    await expect(
      inRollback(prisma, async (tx) => {
        await emptyIdentityTables(tx);
        await seedIdentity(tx, CONFIG, hasher);
        await seedIdentity(tx, { ...CONFIG, admin: { username: 'zz_other', password: 'correct-horse-staple' } }, hasher);
      }),
    ).rejects.toBeInstanceOf(SeedConflictError);
  });

  it('refuses an admin username already used by a student', async () => {
    await expect(
      inRollback(prisma, async (tx) => {
        await emptyIdentityTables(tx);
        await seedIdentity(tx, { ...CONFIG, admin: { username: 'zz_admin', password: 'correct-horse-staple' } }, hasher)
          .then(() => tx.user.deleteMany({ where: { role: 'SUPER_ADMIN' } }));
        await seedIdentity(tx, { ...CONFIG, admin: { username: 'zz_demo', password: 'correct-horse-staple' } }, hasher);
      }),
    ).rejects.toThrow(/already used by a student/);
  });

  it('skips the demo student when disabled', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      const report = await seedIdentity(tx, { ...CONFIG, demoStudent: null }, hasher);
      expect(report.demoStudent).toBe('skipped');
      expect(await tx.user.count({ where: { role: 'STUDENT' } })).toBe(0);
    });
  });
});
