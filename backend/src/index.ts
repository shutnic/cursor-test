import { config } from "dotenv";
import { createApp } from "./app.js";
import { createStorage, readStorageKind } from "./storage.js";

config({ path: [".env", "../.env"] });

const port = Number(process.env.PORT ?? 3001);
const storage = await createStorage(
  readStorageKind(process.env.STORAGE),
  process.env.DATABASE_URL,
);
const app = createApp(storage.repository, storage.storage);

const server = app.listen(port, () => {
  console.log(
    `Backend listening on http://localhost:${port} (storage=${storage.storage})`,
  );
});

async function shutdown(): Promise<void> {
  server.close();
  await storage.close();
}

process.on("SIGINT", () => {
  void shutdown();
});
process.on("SIGTERM", () => {
  void shutdown();
});
