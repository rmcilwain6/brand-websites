import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const appDir = path.resolve(__dirname, '..');
const helperPath = path.join(appDir, 'lib/require-admin-page');

/** Pages that must work without a session. */
const PUBLIC_PAGES = ['login/page.tsx'];

const adminPages = readdirSync(appDir, { recursive: true, encoding: 'utf8' })
  .map((file) => file.split(path.sep).join('/'))
  .filter((file) => /(^|\/)page\.(tsx?|jsx?)$/.test(file) && !PUBLIC_PAGES.includes(file))
  .sort();

/** True when the default-exported component's first statement is `requireAdminPage();`. */
const checksSessionFirst = (file: string): boolean => {
  const fullPath = path.join(appDir, file);
  const { statements } = ts.createSourceFile(
    fullPath,
    readFileSync(fullPath, 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );

  const importsHelper = statements.some(
    (s) =>
      ts.isImportDeclaration(s) &&
      ts.isStringLiteral(s.moduleSpecifier) &&
      path.resolve(path.dirname(fullPath), s.moduleSpecifier.text) === helperPath
  );

  const exported = statements.find(ts.isExportAssignment)?.expression;
  const component = statements
    .filter(ts.isVariableStatement)
    .flatMap((s) => [...s.declarationList.declarations])
    .find((d) => exported && d.name.getText() === exported.getText())?.initializer;

  if (!importsHelper || !component || !ts.isArrowFunction(component)) return false;
  if (!ts.isBlock(component.body)) return false;

  return component.body.statements[0]?.getText() === 'requireAdminPage();';
};

describe('admin pages', () => {
  it('finds the admin pages', () => {
    expect(adminPages).toContain('page.tsx');
    expect(adminPages).toContain('bookings/[id]/page.tsx');
  });

  it.each(adminPages)('%s calls requireAdminPage() first', (file) => {
    expect(
      checksSessionFirst(file),
      `app/${file}: make requireAdminPage() the first statement of the default-exported ` +
        'arrow-function component (see app/lib/require-admin-page.ts)'
    ).toBe(true);
  });
});
