import { type FormEvent, useEffect, useState } from "react";
import { createTask, listTasks, setTaskCompleted, type Task } from "./api";

export function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function refresh(): Promise<void> {
    const next = await listTasks();
    setTasks(next);
  }

  useEffect(() => {
    refresh()
      .catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "Не удалось загрузить задачи");
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Название задачи не должно быть пустым");
      return;
    }

    try {
      await createTask(title);
      setTitle("");
      await refresh();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать задачу");
    }
  }

  async function onToggle(task: Task): Promise<void> {
    setError(null);
    try {
      const updated = await setTaskCompleted(task.id, !task.completed);
      setTasks((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Не удалось обновить задачу");
    }
  }

  return (
    <main>
      <h1>Трекер задач</h1>
      <form onSubmit={(event) => void onSubmit(event)}>
        <label htmlFor="title">Новая задача</label>
        <div className="row">
          <input
            id="title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Название"
          />
          <button type="submit">Создать</button>
        </div>
      </form>

      {error ? <p className="error">{error}</p> : null}
      {loading ? <p>Загрузка…</p> : null}

      {!loading && tasks.length === 0 ? <p>Задач пока нет.</p> : null}

      <ul>
        {tasks.map((task) => (
          <li key={task.id}>
            <label>
              <input
                type="checkbox"
                checked={task.completed}
                onChange={() => void onToggle(task)}
              />
              <span className={task.completed ? "done" : undefined}>{task.title}</span>
            </label>
          </li>
        ))}
      </ul>
    </main>
  );
}
