import type { Task } from "./types.js";

export interface TaskRepository {
  list(): Promise<Task[]>;
  create(title: string): Promise<Task>;
  setCompleted(id: string, completed: boolean): Promise<Task | null>;
  ping(): Promise<void>;
}
