import { expect, beforeEach, afterEach } from "bun:test";

// Global test setup
beforeEach(() => {
  // Reset any global state before each test
});

afterEach(() => {
  // Cleanup after each test
});

// Mock console for cleaner test output
global.console = {
  ...console,
  // Uncomment to suppress console.log during tests
  // log: () => {},
  // debug: () => {},
  // info: () => {},
  // warn: () => {},
  // error: () => {},
};

// Global test utilities
export const createMockDocument = (content: string, uri = "file:///test.cr") => ({
  uri,
  content,
  version: 1,
  languageId: "crystal" as const,
});

export const createMockPosition = (line: number, character: number) => ({
  line,
  character,
});

export const createMockRange = (start: any, end: any) => ({
  start,
  end,
});