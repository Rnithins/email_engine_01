import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['ts', 'js', 'json'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: ['src/**/*.ts'],
  coverageDirectory: 'coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@platform/shared$': '<rootDir>/../../packages/shared/src/index.ts',
    '^@platform/shared/(.*)$': '<rootDir>/../../packages/shared/src/$1',
  },
};

export default config;
