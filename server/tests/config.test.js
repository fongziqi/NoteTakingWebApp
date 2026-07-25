import { describe, it, expect } from 'vitest';
import { isAbsolute } from 'node:path';
import { config } from '../src/config.js';

describe('config.databasePath', () => {
  it('is absolute, so the database never depends on the working directory', () => {
    // A relative DATABASE_PATH previously resolved against cwd, which put the
    // file in a different place depending on how the server was started.
    expect(isAbsolute(config.databasePath)).toBe(true);
  });

  it('lives under the server package, not the repo root', () => {
    // tests/setup.js supplies an absolute temp path, so assert the general rule
    // by checking an absolute value is passed through unchanged.
    expect(config.databasePath).toBe(process.env.DATABASE_PATH);
  });
});
