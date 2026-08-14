const { pathsToModuleNameMapper } = require('ts-jest');

module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  modulePathIgnorePatterns: ["<rootDir>/dist/"],
  testMatch: ["**/**/*.test.ts"],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { isolatedModules: true }]
  },
  moduleNameMapper: {
    '^@nfe/(.*)$': '<rootDir>/../../packages/$1/src',
  }
};
