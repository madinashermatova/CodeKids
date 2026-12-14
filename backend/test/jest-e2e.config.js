// HTTP-level tests: test/**/*.e2e-spec.ts (boots the real Nest app in-process).
module.exports = {
  rootDir: '.',
  testEnvironment: 'node',
  // Separate <db>_test database, created + migrated before the run (see support/global-setup.js).
  globalSetup: '<rootDir>/support/global-setup.js',
  // Suites share one database; run them one at a time.
  maxWorkers: 1,
  // Decorator metadata for Nest DI and class-transformer (main.ts imports it at runtime).
  setupFiles: ['reflect-metadata'],
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/../tsconfig.json' }] },
  moduleFileExtensions: ['ts', 'js', 'json'],
  // Generated Prisma client uses NodeNext-style './x.js' imports for .ts sources.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
};
