import { config } from "dotenv";
import express, { type Express } from "express";
import { createApp } from "./create-app.js";
import { createStorage, readStorageKind, type StorageHandle } from "./storage.js";

config({ path: [".env.local", "../.env.local", ".env", "../.env"] });

const port = Number(process.env.PORT ?? 3001);
const app = express();

let storage: StorageHandle | undefined;
let ready: Promise<Express> | undefined;

function isVercelRuntime(): boolean {
  return Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
}

async function getApp(): Promise<Express> {
  if (!ready) {
    ready = (async () => {
      storage = await createStorage(
        readStorageKind(process.env.STORAGE),
        process.env.DATABASE_URL,
      );
      return createApp(storage.repository, storage.storage);
    })();
  }

  return ready;
}

app.use((req, res, next) => {
  void getApp()
    .then((inner) => {
      inner(req, res, next);
    })
    .catch(next);
});

export default app;

if (!isVercelRuntime()) {
  void getApp()
    .then(() => {
      const server = app.listen(port, () => {
        console.log(
          `Backend listening on http://localhost:${port} (storage=${storage?.storage ?? "unknown"})`,
        );
      });

      async function shutdown(): Promise<void> {
        server.close();
        await storage?.close();
      }

      process.on("SIGINT", () => {
        void shutdown();
      });
      process.on("SIGTERM", () => {
        void shutdown();
      });
    })
    .catch((error: unknown) => {
      console.error(error);
      process.exit(1);
    });
}
