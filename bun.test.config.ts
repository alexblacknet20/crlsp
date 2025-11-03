/// <reference types="bun-types" />

export default {
  testMatch: ["**/*.test.ts"],
  testEnvironment: "node",
  preload: ["./tests/setup.ts"],
  coverage: {
    provider: "v8",
    reporter: ["text", "json"],
    exclude: [
      "dist/**",
      "tests/**",
      "**/*.d.ts",
      "**/*.test.ts"
    ]
  }
};