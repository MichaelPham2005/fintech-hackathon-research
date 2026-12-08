import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('preserves every CSS design token from the confirmed frontend source of truth', () => {
  const sot = readFileSync('../docs/frontend/05_frontend.md', 'utf8');
  const styles = readFileSync('src/app/globals.css', 'utf8');
  const expectedRoot = sot.match(/:root\s*\{([^}]+)\}/)?.[1];
  expect(expectedRoot).toBeTruthy();
  const actualRoot = styles.match(/:root\s*\{([^}]+)\}/)?.[1] ?? '';
  const declarations = (text: string) =>
    Object.fromEntries(
      Array.from(text.matchAll(/(--[\w-]+):\s*([^;]+);/g), (match) => [
        match[1],
        match[2].replace(/\s+/g, ' ').toLowerCase(),
      ]),
    );
  expect(declarations(actualRoot)).toMatchObject(declarations(expectedRoot!));
});
