import { useState, useEffect } from 'react';

/**
 * Vibecoding Project Tracker — starter scaffold.
 *
 * This file is intentionally almost empty. The boilerplate (Vite, React,
 * Tailwind) is configured for you, plus a few shared constants and a
 * localStorage helper. Everything visible on screen, you build.
 *
 * Where to start (build sequence in Phase 3):
 *   - M4  data-model    : render the four columns and the task cards below.
 *   - M5  crud-modal    : add the "+" button modal and the edit-on-click modal.
 *   - M6  tag-style     : feature vs. bug color coding (uses DESIGN.md §2 colors).
 *   - M7  task-owner    : assignee badge (you or an AI teammate) + "Hand off to..." dropdown.
 *   - M8  due-tint      : color cards by due date (uses DESIGN.md §2 due-state colors).
 *   - M9  context       : a curated Context briefing field on the modal.
 *   - M10 copy-prompt   : a "Copy as Prompt Context" button that serializes the task + context.
 *   - M11 project-deliverables : the Anchor Board above the Kanban.
 *   - M12 secret-sauce  : the one open-ended thing that makes your tracker yours.
 *
 * Search the file for `TODO M<n>` to find the right hook for each milestone.
 */

/**
 * @typedef {Object} Task
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {'feature'|'bug'} type
 * @property {'todo'|'in-progress'|'review'|'done'} status
 * @property {string} assignee
 * @property {string|null} dueDate     ISO 'YYYY-MM-DD'
 * @property {string} createdDate      ISO 'YYYY-MM-DD'
 */

// The four columns of the board, in render order.
// Use these IDs everywhere — do not invent new ones.
export const STAGES = [
  { id: 'todo', label: 'To Do' },
  { id: 'in-progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

// Replace these placeholders with your name and your AI teammates from PRD §8 before M4.
// They become the only valid values for `Task.assignee`.
export const TEAM = ['Dahyeon', 'Claude', 'Antigravity'];

/**
 * A tiny localStorage hook — survives reloads, no library needed.
 *
 * Usage:
 *   const [tasks, setTasks] = useLocalStorage('vibetracker.tasks', []);
 */
export function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw != null ? JSON.parse(raw) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota or private-mode error — silently ignore for hackathon */
    }
  }, [key, value]);

  return [value, setValue];
}

// Seed data shown on first load (before anything is saved to localStorage).
const SEED_TASKS = [
  {
    id: 't1',
    title: 'Set up the Kanban board layout',
    description: 'Render the four columns from STAGES.',
    type: 'feature',
    status: 'done',
    assignee: 'Dahyeon',
    dueDate: '2026-12-09',
    createdDate: '2026-12-08',
  },
  {
    id: 't2',
    title: 'Build the create / edit task modal',
    description: 'Every Task field, opened from "+" or a card click.',
    type: 'feature',
    status: 'in-progress',
    assignee: 'Claude',
    dueDate: '2026-12-12',
    createdDate: '2026-12-09',
  },
  {
    id: 't3',
    title: 'Fix blank screen on first load',
    description: 'TEAM names were unquoted identifiers.',
    type: 'bug',
    status: 'review',
    assignee: 'Antigravity',
    dueDate: '2026-12-11',
    createdDate: '2026-12-10',
  },
  {
    id: 't4',
    title: 'Add feature vs. bug color coding',
    description: 'Use the DESIGN.md §2 type colors.',
    type: 'feature',
    status: 'todo',
    assignee: 'Dahyeon',
    dueDate: '2026-12-15',
    createdDate: '2026-12-10',
  },
];

function TaskCard({ task }) {
  return (
    <article className="rounded-lg border border-zinc-200 bg-surface-card p-3 transition-shadow hover:shadow-sm">
      <h3 className="text-sm font-medium text-ink-primary">{task.title}</h3>
      <p className="mt-2 text-xs text-ink-muted">
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-ink-primary">
          @{task.assignee}
        </span>
      </p>
    </article>
  );
}

function Column({ stage, tasks }) {
  return (
    <section className="flex min-h-[16rem] flex-col rounded-lg bg-zinc-100/70 p-3">
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-primary">
          {stage.label}
        </h2>
        <span className="text-xs text-ink-muted">{tasks.length}</span>
      </header>
      <div className="flex flex-1 flex-col gap-2">
        {tasks.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-center text-xs text-ink-muted">
            Nothing here yet — drop a card in.
          </p>
        ) : (
          tasks.map((task) => <TaskCard key={task.id} task={task} />)
        )}
      </div>
    </section>
  );
}

export default function App() {
  const [tasks, setTasks] = useLocalStorage('vibetracker.tasks', SEED_TASKS);

  // TODO M5 crud-modal:
  //   const [editing, setEditing] = useState(null);
  //
  // TODO M11 project-deliverables:
  //   const [anchors, setAnchors] = useLocalStorage('vibetracker.anchors', [...]);

  return (
    <div className="min-h-screen p-6">
      <header className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Vibecoding Project Tracker
          </h1>
          <p className="text-sm text-slate-500">
            {/* Replace this line with your tracker name from PRD §11. */}
            Starter
          </p>
        </div>
      </header>

      {/* TODO M11 project-deliverables: render the Anchor Board (Presentation / Demo / Report / Documentation) above the board. */}

      {/*
        TODO M5 crud-modal:
          Add a "+" button that opens a modal with every Task field.
          Clicking a card should open the same modal in edit mode.
      */}
      <main className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage) => (
          <Column
            key={stage.id}
            stage={stage}
            tasks={tasks.filter((t) => t.status === stage.id)}
          />
        ))}
      </main>
    </div>
  );
}
