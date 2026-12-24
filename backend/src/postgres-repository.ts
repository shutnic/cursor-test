import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { TaskRepository } from "./repository.js";
import type { Task } from "./types.js";

type TaskRow = {
  id: string;
  title: string;
  completed: boolean;
  created_at: Date;
};

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    completed: row.completed,
    createdAt: row.created_at.toISOString(),
  };
}

export async function migrate(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id uuid PRIMARY KEY,
      title text NOT NULL,
      completed boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL
    )
  `);
}

export class PostgresTaskRepository implements TaskRepository {
  constructor(private readonly pool: Pool) {}

  async list(): Promise<Task[]> {
    const result = await this.pool.query<TaskRow>(
      `SELECT id, title, completed, created_at
       FROM tasks
       ORDER BY created_at DESC, id DESC`,
    );
    return result.rows.map(toTask);
  }

  async create(title: string): Promise<Task> {
    const task: Task = {
      id: randomUUID(),
      title,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    await this.pool.query(
      `INSERT INTO tasks (id, title, completed, created_at)
       VALUES ($1, $2, $3, $4)`,
      [task.id, task.title, task.completed, task.createdAt],
    );

    return task;
  }

  async setCompleted(id: string, completed: boolean): Promise<Task | null> {
    const result = await this.pool.query<TaskRow>(
      `UPDATE tasks
       SET completed = $2
       WHERE id = $1
       RETURNING id, title, completed, created_at`,
      [id, completed],
    );

    const row = result.rows[0];
    return row ? toTask(row) : null;
  }

  async ping(): Promise<void> {
    await this.pool.query("SELECT 1");
  }
}
