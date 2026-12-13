import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIXTURE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

function safeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 160);
}

export async function readFixture<T>(key: string): Promise<T | null> {
  try {
    const raw = await readFile(path.join(FIXTURE_DIR, `${safeKey(key)}.json`), 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function hasFixture(key: string): Promise<boolean> {
  const value = await readFixture(key);
  return value !== null;
}

export { safeKey as fixtureKey };
