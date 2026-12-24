import pg from "pg";
import { MemoryTaskRepository } from "./memory-repository.js";
import { migrate, PostgresTaskRepository } from "./postgres-repository.js";
import type { TaskRepository } from "./repository.js";
import type { StorageKind } from "./types.js";

export type StorageHandle = {
  storage: StorageKind;
  repository: TaskRepository;
  close: () => Promise<void>;
};

export function readStorageKind(value: string | undefined): StorageKind {
  if (!value) {
    return process.env.VERCEL ? "postgres" : "memory";
  }

  if (value === "memory") {
    if (process.env.VERCEL) {
      throw new Error("STORAGE=postgres is required on Vercel");
    }
    return "memory";
  }

  if (value === "postgres") {
    return "postgres";
  }

  throw new Error(`Unsupported STORAGE value: ${value}`);
}

export async function createStorage(
  kind: StorageKind,
  databaseUrl: string | undefined,
): Promise<StorageHandle> {
  if (kind === "memory") {
    return {
      storage: "memory",
      repository: new MemoryTaskRepository(),
      close: async () => undefined,
    };
  }

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required when STORAGE=postgres");
  }

  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: process.env.VERCEL ? 1 : 10,
  });
  const migrateUrl = process.env.DATABASE_URL_UNPOOLED ?? databaseUrl;
  const migratePool =
    migrateUrl === databaseUrl
      ? pool
      : new pg.Pool({ connectionString: migrateUrl, max: 1 });

  try {
    await migrate(migratePool);
  } finally {
    if (migratePool !== pool) {
      await migratePool.end();
    }
  }

  return {
    storage: "postgres",
    repository: new PostgresTaskRepository(pool),
    close: async () => {
      await pool.end();
    },
  };
}
