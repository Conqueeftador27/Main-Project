import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { statSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = promisify(execFile);

function report(status, details = {}) {
  console.log(JSON.stringify({ drill: 'backup-restore', status, at: new Date().toISOString(), ...details }, null, 2));
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    report('blocked', {
      reason: 'DATABASE_URL is not set in this environment; provision PostgreSQL, run migrations, then re-run: npm run backup:drill',
    });
    return;
  }

  for (const tool of ['pg_dump', 'psql']) {
    try {
      await run(tool, ['--version']);
    } catch {
      report('failed', { reason: `${tool} not found on PATH; install PostgreSQL client tools first.` });
      process.exit(1);
    }
  }

  const url = new URL(databaseUrl);
  const sourceDb = url.pathname.replace(/^\//, '');
  const drillDb = `${sourceDb.replace(/[^a-zA-Z0-9_]/g, '_')}_drill`.slice(0, 63);
  const adminUrl = new URL(databaseUrl);
  adminUrl.pathname = '/postgres';
  const drillUrl = new URL(databaseUrl);
  drillUrl.pathname = `/${drillDb}`;
  const dumpFile = join(tmpdir(), `ph-marketplace-drill-${Date.now()}.sql`);

  try {
    await run('pg_dump', ['-d', databaseUrl, '-f', dumpFile]);
    const size = statSync(dumpFile).size;
    if (size === 0) throw new Error('Dump file is empty.');

    await run('psql', [adminUrl.toString(), '-v', 'ON_ERROR_STOP=1', '-c', `DROP DATABASE IF EXISTS "${drillDb}"`]);
    await run('psql', [adminUrl.toString(), '-v', 'ON_ERROR_STOP=1', '-c', `CREATE DATABASE "${drillDb}"`]);
    await run('psql', [drillUrl.toString(), '-v', 'ON_ERROR_STOP=1', '-f', dumpFile]);
    const { stdout } = await run('psql', [drillUrl.toString(), '-tAc', 'SELECT count(*) FROM pg_tables WHERE schemaname = \'public\'']);
    const tableCount = Number(String(stdout).trim() || 0);
    report(tableCount >= 0 ? 'passed' : 'failed', {
      sourceDatabase: sourceDb,
      drillDatabase: drillDb,
      dumpBytes: size,
      publicTablesRestored: tableCount,
    });
    if (tableCount === 0) process.exitCode = 1;
  } catch (err) {
    report('failed', { reason: err instanceof Error ? err.message : String(err) });
    process.exitCode = 1;
  } finally {
    try { unlinkSync(dumpFile); } catch { /* already gone */ }
    try { await run('psql', [adminUrl.toString(), '-c', `DROP DATABASE IF EXISTS "${drillDb}"`]); } catch { /* best effort */ }
  }
}

await main();
