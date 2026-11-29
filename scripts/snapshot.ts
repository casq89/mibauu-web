/**
 * Saves / restores a local development snapshot: the Docker database plus the uploaded
 * images. Both are needed together, because deleting a product or offer also deletes its
 * image file from disk.
 *
 *   yarn snapshot:save      # overwrites the previous snapshot
 *   yarn snapshot:restore   # puts the database and images back as they were saved
 *
 * The snapshot lives outside the repo (default `../mibauu-backup`, override with
 * SNAPSHOT_DIR) so it never ends up in a commit. Requires `docker compose up -d`.
 * Only meant for the local Docker database: never run it against production.
 */
import { loadEnvConfig } from '@next/env';
import { spawn } from 'node:child_process';
import { cpSync, createReadStream, createWriteStream, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
loadEnvConfig(root);

const snapshotDir = path.resolve(root, process.env.SNAPSHOT_DIR ?? '../mibauu-backup');
const dumpFile = path.join(snapshotDir, 'db.sql');
const snapshotUploads = path.join(snapshotDir, 'uploads');
const uploadsDir = path.resolve(root, process.env.UPLOADS_DIR ?? './storage/uploads');
const dbUser = process.env.POSTGRES_USER ?? 'mibauu';
const dbName = process.env.POSTGRES_DB ?? 'mibauu';

/** Runs `docker compose exec -T db <args>`, optionally piping a file in or out. */
const dockerExec = (args: string[], io: { stdinFile?: string; stdoutFile?: string } = {}) =>
  new Promise<void>((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'db', ...args], {
      cwd: root,
      // Query results (psql prints setval rows) are noise; errors still go to stderr.
      stdio: [io.stdinFile ? 'pipe' : 'ignore', io.stdoutFile ? 'pipe' : 'ignore', 'inherit'],
    });
    if (io.stdinFile) createReadStream(io.stdinFile).pipe(child.stdin!);
    if (io.stdoutFile) child.stdout!.pipe(createWriteStream(io.stdoutFile));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`docker compose exec exited with code ${code}`))
    );
  });

const save = async () => {
  mkdirSync(snapshotDir, { recursive: true });
  await dockerExec(['pg_dump', '-U', dbUser, '-d', dbName, '--clean', '--if-exists', '--no-owner'], {
    stdoutFile: dumpFile,
  });
  rmSync(snapshotUploads, { recursive: true, force: true });
  if (existsSync(uploadsDir)) cpSync(uploadsDir, snapshotUploads, { recursive: true });
  console.warn(`Snapshot saved in ${snapshotDir}`);
};

const restore = async () => {
  if (!existsSync(dumpFile)) {
    console.error(`No snapshot found in ${snapshotDir}. Run "yarn snapshot:save" first.`);
    process.exit(1);
  }
  // Database first: if it fails, the images are left untouched.
  await dockerExec(
    ['psql', '-q', '-v', 'ON_ERROR_STOP=1', '--single-transaction', '-U', dbUser, '-d', dbName],
    { stdinFile: dumpFile }
  );
  rmSync(uploadsDir, { recursive: true, force: true });
  mkdirSync(uploadsDir, { recursive: true });
  if (existsSync(snapshotUploads)) cpSync(snapshotUploads, uploadsDir, { recursive: true });
  console.warn(`Snapshot restored from ${snapshotDir}. Reload the dashboard (you may need to log in again).`);
};

const command = process.argv[2];
const actions: Record<string, () => Promise<void>> = { save, restore };

if (!actions[command]) {
  console.error('Usage: yarn snapshot:save | yarn snapshot:restore');
  process.exit(1);
}

actions[command]().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
