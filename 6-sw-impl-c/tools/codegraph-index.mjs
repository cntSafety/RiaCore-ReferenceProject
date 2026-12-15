#!/usr/bin/env node
/*
 * codegraph-index.mjs - regenerates codegraph/codegraph.db, the input of
 * RiaCore's Codegraph importer, with the external npm tool
 * @colbymchenry/codegraph at the pinned version 1.6.7.
 *
 * Why a staging copy: Codegraph stores paths relative to the folder it
 * indexes and puts its database into <folder>/.codegraph/. RiaD resolves
 * paths against the ref-project root, so the indexed paths must read
 * "6-sw-impl-c/src/...". Indexing the ref-project root itself would also index
 * every other file of the ref-project and leave a .codegraph folder there.
 * This script therefore copies src/ into a temporary folder with the same
 * relative layout (<tmp>/6-sw-impl-c/src), indexes that folder and copies
 * the resulting database to codegraph/codegraph.db.
 *
 * The copy is switched from journal mode WAL (as Codegraph writes it) to
 * DELETE. The content stays the same; a reader such as the RiaCore importer
 * then opens it without creating -wal/-shm side files in the workspace.
 *
 * The database holds no absolute path. It is not byte-for-byte reproducible:
 * Codegraph records index and file-modification time stamps. Nodes and edges
 * are reproducible for unchanged sources.
 *
 * Usage (needs Node.js >= 22.5 for node:sqlite and network access to the npm
 * registry):
 *   node tools/codegraph-index.mjs
 */

import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODEGRAPH = '@colbymchenry/codegraph@1.6.7';

const TOOL_DIR = dirname(fileURLToPath(import.meta.url));
const IMPL_DIR = resolve(TOOL_DIR, '..');
const TARGET_DIR = join(IMPL_DIR, 'codegraph');

const stage = mkdtempSync(join(tmpdir(), 'tds-codegraph-'));
try {
  cpSync(join(IMPL_DIR, 'src'), join(stage, basename(IMPL_DIR), 'src'), { recursive: true });
  // One command string through the shell, so that npx resolves on every
  // platform (npx.cmd on Windows); the staging path is quoted.
  const result = spawnSync(`npx --yes ${CODEGRAPH} init --yes "${stage}"`, { stdio: 'inherit', shell: true });
  if (result.status !== 0) {
    process.stderr.write(`codegraph init failed (exit ${result.status ?? result.error})\n`);
    process.exit(1);
  }
  const db = join(stage, '.codegraph', 'codegraph.db');
  if (!existsSync(db)) {
    process.stderr.write(`no database at ${db}\n`);
    process.exit(1);
  }
  for (const suffix of ['-wal', '-journal']) {
    if (existsSync(db + suffix)) {
      process.stderr.write(`unexpected ${basename(db + suffix)} next to the database; rerun\n`);
      process.exit(1);
    }
  }
  mkdirSync(TARGET_DIR, { recursive: true });
  const out = join(TARGET_DIR, 'codegraph.db');
  for (const suffix of ['', '-wal', '-shm', '-journal']) rmSync(out + suffix, { force: true });
  copyFileSync(db, out);
  const sqlite = new DatabaseSync(out);
  sqlite.exec('PRAGMA journal_mode = DELETE');
  sqlite.close();
  process.stdout.write('wrote codegraph/codegraph.db\n');
} finally {
  rmSync(stage, { recursive: true, force: true });
}
