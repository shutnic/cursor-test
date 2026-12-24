import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { after, before, describe, test } from "node:test";
import pg from "pg";
import { createApp } from "./create-app.js";
import { MemoryTaskRepository } from "./memory-repository.js";
import { createStorage } from "./storage.js";
import type { StorageKind, Task } from "./types.js";

type JsonValue = Task | Task[] | { error: string } | { status: string; storage: string };

async function withServer(
  storage: StorageKind,
  run: (baseUrl: string) => Promise<void>,
): Promise<void> {
  if (storage === "postgres") {
    if (!process.env.DATABASE_URL) {
      throw new Error("DATABASE_URL is required for postgres tests");
    }
    const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
    await pool.query("TRUNCATE TABLE tasks");
    await pool.end();
  }

  const handle =
    storage === "memory"
      ? {
          storage,
          repository: new MemoryTaskRepository(),
          close: async () => undefined,
        }
      : await createStorage("postgres", process.env.DATABASE_URL);

  const app = createApp(handle.repository, handle.storage);
  const server: Server = createServer(app);

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("Failed to bind test server");
  }

  try {
    await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    await handle.close();
  }
}

async function request(
  baseUrl: string,
  path: string,
  init?: RequestInit,
): Promise<{ status: number; body: JsonValue }> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  return {
    status: response.status,
    body: (await response.json()) as JsonValue,
  };
}

function isTask(value: JsonValue): value is Task {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    "title" in value &&
    "completed" in value &&
    "createdAt" in value
  );
}

function registerSuite(storage: StorageKind): void {
  describe(`task API (${storage})`, () => {
    test("creates a task, lists newest first, and toggles completion", async () => {
      await withServer(storage, async (baseUrl) => {
        const first = await request(baseUrl, "/api/tasks", {
          method: "POST",
          body: JSON.stringify({ title: "  First task  " }),
        });
        assert.equal(first.status, 201);
        assert.equal(isTask(first.body), true);
        if (!isTask(first.body)) {
          return;
        }
        assert.equal(first.body.title, "First task");
        assert.equal(first.body.completed, false);
        assert.match(first.body.createdAt, /^\d{4}-\d{2}-\d{2}T/);

        await new Promise((resolve) => setTimeout(resolve, 5));

        const second = await request(baseUrl, "/api/tasks", {
          method: "POST",
          body: JSON.stringify({ title: "Second task" }),
        });
        assert.equal(second.status, 201);
        assert.equal(isTask(second.body), true);
        if (!isTask(second.body)) {
          return;
        }

        const list = await request(baseUrl, "/api/tasks");
        assert.equal(list.status, 200);
        assert.equal(Array.isArray(list.body), true);
        if (!Array.isArray(list.body)) {
          return;
        }
        assert.equal(list.body[0]?.id, second.body.id);
        assert.equal(list.body[1]?.id, first.body.id);

        const completed = await request(baseUrl, `/api/tasks/${first.body.id}`, {
          method: "PATCH",
          body: JSON.stringify({ completed: true }),
        });
        assert.equal(completed.status, 200);
        assert.equal(isTask(completed.body), true);
        if (!isTask(completed.body)) {
          return;
        }
        assert.equal(completed.body.completed, true);

        const reopened = await request(baseUrl, `/api/tasks/${first.body.id}`, {
          method: "PATCH",
          body: JSON.stringify({ completed: false }),
        });
        assert.equal(reopened.status, 200);
        assert.equal(isTask(reopened.body), true);
        if (isTask(reopened.body)) {
          assert.equal(reopened.body.completed, false);
        }
      });
    });

    test("rejects an empty title", async () => {
      await withServer(storage, async (baseUrl) => {
        const response = await request(baseUrl, "/api/tasks", {
          method: "POST",
          body: JSON.stringify({ title: "   " }),
        });
        assert.equal(response.status, 400);
      });
    });

    test("returns 404 for an unknown task", async () => {
      await withServer(storage, async (baseUrl) => {
        const response = await request(
          baseUrl,
          "/api/tasks/11111111-1111-4111-8111-111111111111",
          {
            method: "PATCH",
            body: JSON.stringify({ completed: true }),
          },
        );
        assert.equal(response.status, 404);
      });
    });

    test("reports health", async () => {
      await withServer(storage, async (baseUrl) => {
        const response = await request(baseUrl, "/api/health");
        assert.equal(response.status, 200);
        assert.deepEqual(response.body, { status: "ok", storage });
      });
    });
  });
}

registerSuite("memory");

const postgresEnabled = Boolean(process.env.DATABASE_URL);

describe("task API (postgres)", { skip: !postgresEnabled }, () => {
  before(async () => {
    if (!process.env.DATABASE_URL) {
      return;
    }
    const handle = await createStorage("postgres", process.env.DATABASE_URL);
    await handle.close();
  });

  after(async () => undefined);

  registerSuite("postgres");
});
