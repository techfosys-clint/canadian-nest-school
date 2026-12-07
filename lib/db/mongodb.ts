
import dns from 'node:dns';
import mongoose from 'mongoose';

// On some Windows setups Node's resolver only sees 127.0.0.1 (no DNS server
// there), so `mongodb+srv://` SRV lookups fail with ECONNREFUSED even though
// the OS resolves fine. In development, fall back to public resolvers.
if (process.env.NODE_ENV !== 'production') {
  const servers = dns.getServers();
  if (servers.length > 0 && servers.every((s) => s === '127.0.0.1' || s === '::1')) {
    dns.setServers(['1.1.1.1', '8.8.8.8']);
  }
}

const DATABASE_URL =
  process.env.DATABASE_URL || 'mongodb://127.0.0.1/canadian-nest-school';

if (!DATABASE_URL) {
  throw new Error(
    'Please define the DATABASE_URL environment variable inside .env.local',
  );
}

/**
 * Global is used here to maintain a cached connection across hot reloads
 * in development. This prevents connections growing exponentially
 * during API Route usage.
 */
let cached = (global as any).mongoose;

if (!cached) {
  cached = (global as any).mongoose = { conn: null, promise: null };
}

/**
 * Register all Mongoose models so that populate() calls never throw
 * "Schema hasn't been registered for model X" errors, regardless of
 * which server file initiates the database connection first.
 */
async function registerModels() {
  // Dynamic import keeps registration lazy and avoids circular-module issues.
  await import('./models');
}

export async function connectToDatabase() {
  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = mongoose
      .connect(DATABASE_URL, opts)
      .then((mongooseInstance) => {
        return mongooseInstance;
      });
  }

  try {
    cached.conn = await cached.promise;
    // Always ensure all models are registered after connecting
    await registerModels();
  } catch (e: any) {
    cached.promise = null;
    throw e;
  }

  return cached.conn;
}
