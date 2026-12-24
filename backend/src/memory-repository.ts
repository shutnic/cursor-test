import { randomUUID } from "node:crypto";
import type { TaskRepository } from "./repository.js";
import type { Task } from "./types.js";

export class MemoryTaskRepository implements TaskRepository {
  private readonly tasks = new Map<string, Task>();

  async list(): Promise<Task[]> {
    return [...this.tasks.values()].sort((left, right) =>
      right.createdAt.localeCompare(left.createdAt),
    );
  }

  async create(title: string): Promise<Task> {
    const task: Task = {
      id: randomUUID(),
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };
    this.tasks.set(task.id, task);
    return task;
  }

  async setCompleted(id: string, completed: boolean): Promise<Task | null> {
    const current = this.tasks.get(id);
    if (!current) {
      return null;
    }

    const updated = { ...current, completed };
    this.tasks.set(id, updated);
    return updated;
  }

  async ping(): Promise<void> {
    return;
  }
}
