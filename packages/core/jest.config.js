/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  moduleNameMapper: {
    "^@nfe/config$": "<rootDir>/../config/src/index.ts"
  },
  modulePathIgnorePatterns: ["<rootDir>/dist/"],
  testMatch: ["**/**/*.test.ts"],
};
