import { PasswordHasher } from '../src/auth/password-hasher';
import { DEMO_ACCOUNTS, seedDemoAccounts } from '../src/database/seed/demo-accounts';
import { PrismaClient } from '../src/generated/prisma/client';
import { createTestPrisma, emptyIdentityTables, inRollback, resetTestDatabase } from './support/test-db';

describe('demo accounts seed (real DB, rolled back)', () => {
  const hasher = new PasswordHasher();
  let prisma: PrismaClient;

  beforeAll(() => {
    prisma = createTestPrisma();
  });
  afterAll(async () => {
    await prisma.$disconnect();
  });
  beforeEach(async () => {
    await resetTestDatabase(prisma);
  });

  it('creates a demo admin and a labelled demo student that can verify their documented passwords', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      expect(await seedDemoAccounts(tx, hasher)).toEqual({ admin: 'created', student: 'created' });
      const admin = await tx.user.findUniqueOrThrow({ where: { username: DEMO_ACCOUNTS.admin.username } });
      const student = await tx.user.findUniqueOrThrow({ where: { username: DEMO_ACCOUNTS.student.username }, include: { studentProfile: true } });
      expect(admin.role).toBe('SUPER_ADMIN');
      expect(await hasher.verify(admin.passwordHash, DEMO_ACCOUNTS.admin.password)).toBe(true);
      expect(await hasher.verify(student.passwordHash, DEMO_ACCOUNTS.student.password)).toBe(true);
      expect(student.studentProfile?.avatarConfig).toMatchObject({ demo: true });
    });
  });

  it('is idempotent', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      await seedDemoAccounts(tx, hasher);
      expect(await seedDemoAccounts(tx, hasher)).toEqual({ admin: 'unchanged', student: 'unchanged' });
    });
  });

  it('keeps the one real admin and only adds the student', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      await tx.user.create({ data: { username: 'real.admin', passwordHash: await hasher.hash('a-long-real-password'), role: 'SUPER_ADMIN' } });
      expect(await seedDemoAccounts(tx, hasher)).toEqual({ admin: 'other-admin-exists', student: 'created' });
      expect(await tx.user.findUnique({ where: { username: DEMO_ACCOUNTS.admin.username } })).toBeNull();
      expect(await tx.user.count({ where: { role: 'SUPER_ADMIN' } })).toBe(1);
    });
  });

  it('never changes an existing demo account (a changed password stays changed)', async () => {
    await inRollback(prisma, async (tx) => {
      await emptyIdentityTables(tx);
      await seedDemoAccounts(tx, hasher);
      await tx.user.update({ where: { username: DEMO_ACCOUNTS.student.username }, data: { passwordHash: await hasher.hash('changed-by-someone') } });
      await seedDemoAccounts(tx, hasher);
      const student = await tx.user.findUniqueOrThrow({ where: { username: DEMO_ACCOUNTS.student.username } });
      expect(await hasher.verify(student.passwordHash, 'changed-by-someone')).toBe(true);
    });
  });
});
