import cors from "cors";
import express, { type Express } from "express";
import type { TaskRepository } from "./repository.js";
import type { StorageKind } from "./types.js";
import { isUuid, parseCompleted, parseTitle } from "./validate.js";

export function createApp(repository: TaskRepository, storage: StorageKind): Express {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    try {
      await repository.ping();
      res.json({ status: "ok", storage });
    } catch {
      res.status(503).json({ status: "error", storage });
    }
  });

  app.get("/api/tasks", async (_req, res) => {
    const tasks = await repository.list();
    res.json(tasks);
  });

  app.post("/api/tasks", async (req, res) => {
    const title = parseTitle(req.body?.title);
    if (!title) {
      res.status(400).json({ error: "Title must be a non-empty string" });
      return;
    }

    const task = await repository.create(title);
    res.status(201).json(task);
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    const id = req.params.id;
    if (!isUuid(id)) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    const completed = parseCompleted(req.body?.completed);
    if (completed === null) {
      res.status(400).json({ error: "completed must be a boolean" });
      return;
    }

    const task = await repository.setCompleted(id, completed);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    res.json(task);
  });

  return app;
}
