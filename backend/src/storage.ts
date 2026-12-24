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
  if (!value || value === "memory") {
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

  const pool = new pg.Pool({ connectionString: databaseUrl });
  await migrate(pool);

  return {
    storage: "postgres",
    repository: new PostgresTaskRepository(pool),
    close: async () => {
      await pool.end();
    },
  };
}
