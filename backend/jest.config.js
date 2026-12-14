// Unit tests: src/**/*.spec.ts
module.exports = {
  rootDir: 'src',
  testEnvironment: 'node',
  // Decorator metadata for Nest DI and class-transformer (main.ts imports it at runtime).
  setupFiles: ['reflect-metadata'],
  testRegex: '.*\\.spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/../tsconfig.json' }] },
  moduleFileExtensions: ['ts', 'js', 'json'],
  // Generated Prisma client uses NodeNext-style './x.js' imports for .ts sources.
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
};
