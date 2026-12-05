// ============================================================================
// ASK JUNO — database client singleton
// ============================================================================
//
// Selects the data layer automatically based on DATABASE_URL:
//   • PostgreSQL URL (postgres:// / postgresql://) → real Prisma client
//     (`@prisma/client`, generated from server/prisma/schema.prisma). Used in
//     production on Vercel with Prisma Postgres. Requires `npm run prisma:gen`.
//   • SQLite file URL (file:...) → Prisma-compatible shim backed by Node's
//     built-in `node:sqlite` (server/prisma-shim.js). Used for local dev where
//     the Prisma engine binary isn't reachable. Implements the same API surface
//     and applies the existing SQL migrations verbatim.
//
// Both paths expose the identical `prisma` object, so the rest of the server
// is unchanged. DATABASE_URL is the single switch.
// ============================================================================
import { PrismaClient as ShimPrismaClient } from './prisma-shim.js';

const dbUrl = process.env.DATABASE_URL || '';
const isPostgres = /^postgres(ql)?:\/\//i.test(dbUrl);

// One shared client across the process (avoids exhausting connections).
const globalForPrisma = globalThis;

async function createClient() {
  const log = process.env.NODE_ENV === 'production' ? ['error'] : ['error', 'warn'];

  if (isPostgres) {
    // Production: real Prisma + PostgreSQL. Loaded dynamically so the local
    // dev path (shim) doesn't require @prisma/client to be installed/generated.
    const { PrismaClient } = await import('@prisma/client');
    return new PrismaClient({ log });
  }

  // Local dev: node:sqlite shim.
  return new ShimPrismaClient({ log });
}

export const prisma =
  globalForPrisma.prisma ||
  (globalForPrisma.prisma = await createClient());

// Ensure Prisma disconnects cleanly on shutdown (real client only).
if (isPostgres) {
  const shutdown = async () => {
    try { await prisma.$disconnect(); } catch { /* ignore */ }
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
