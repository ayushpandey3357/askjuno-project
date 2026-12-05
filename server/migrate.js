// ============================================================================
// ASK JUNO — SQL migration runner (shim-backed)
// ============================================================================
// Applies the SQL migrations under server/prisma/migrations/ in order. The
// runtime uses server/prisma-shim.js (node:sqlite) so this mirrors the same
// migrations Prisma would apply, without needing the Prisma engine binary.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(__dirname, 'prisma', 'migrations');

async function main() {
  // Instantiate the shim — its constructor applies migrations in order.
  const { PrismaClient } = await import('./prisma-shim.js');
  const client = new PrismaClient();
  // Touch the schema to confirm it applied.
  const tables = client.db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    .all()
    .map((r) => r.name);
  client.$disconnect?.();
  console.log('✓ Migrations applied. Tables:', tables.join(', '));
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
