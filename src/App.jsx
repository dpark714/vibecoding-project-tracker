import { useState, useEffect, useCallback } from 'react';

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

// Today's date as 'YYYY-MM-DD' in the user's local timezone.
const todayISO = () => new Date().toLocaleDateString('en-CA');

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now());

function blankTask() {
  return {
    title: '',
    description: '',
    type: 'feature',
    status: 'todo',
    assignee: TEAM[0],
    dueDate: null,
  };
}

/*
 * M6 tag-style — the single source of truth for how a task type looks.
 * Every place that renders a task reads from here, so colors and icons stay in sync.
 * Class names are written out in full so Tailwind can find them at build time.
 */
const svgProps = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

// Lucide "sparkle"
function FeatureIcon({ className }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
    </svg>
  );
}

// Lucide "bug"
function BugIcon({ className }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="m8 2 1.88 1.88" />
      <path d="M14.12 3.88 16 2" />
      <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
      <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
      <path d="M12 20v-9" />
      <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
      <path d="M6 13H2" />
      <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
      <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
      <path d="M22 13h-4" />
      <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
    </svg>
  );
}

export const TYPE_STYLES = {
  feature: {
    label: 'Feature',
    Icon: FeatureIcon,
    stripe: 'border-l-feature',   // left accent stripe on cards
    topStripe: 'border-t-feature', // top accent stripe on the modal
    text: 'text-feature',
    chip: 'bg-feature/10 text-feature',
    active: 'border-feature bg-feature/10 text-feature',
  },
  bug: {
    label: 'Bug',
    Icon: BugIcon,
    stripe: 'border-l-bug',
    topStripe: 'border-t-bug',
    text: 'text-bug',
    chip: 'bg-bug/10 text-bug',
    active: 'border-bug bg-bug/10 text-bug',
  },
};

const typeStyle = (type) => TYPE_STYLES[type] ?? TYPE_STYLES.feature;

/** Small colored icon badge for a task type. */
function TypeBadge({ type, className = '' }) {
  const { Icon, chip, label } = typeStyle(type);
  return (
    <span
      title={label}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${chip} ${className}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span className="sr-only">{label}</span>
    </span>
  );
}

const inputClass =
  'mt-1 w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30';
const labelClass = 'block text-xs font-medium text-ink-muted';

/**
 * Create / edit modal. `task` is null for create, or an existing Task for edit.
 */
function TaskModal({ task, onSave, onDelete, onClose }) {
  const isEdit = Boolean(task?.id);
  const [form, setForm] = useState(() => ({ ...blankTask(), ...task }));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  // Close on Esc.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = form.title.trim();
    if (!title) return;
    onSave({ ...form, title, dueDate: form.dueDate || null });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className={`w-full max-w-md rounded-xl border-t-4 ${typeStyle(form.type).topStripe} bg-white p-6 shadow-lg`}
      >
        <div className="mb-4 flex items-center gap-2">
          <TypeBadge type={form.type} />
          <h2 id="task-modal-title" className="text-base font-semibold text-ink-primary">
            {isEdit ? 'Edit task' : 'New task'}
          </h2>
        </div>

        <div className="space-y-3">
          <label className={labelClass}>
            Title
            <input
              autoFocus
              required
              value={form.title}
              onChange={set('title')}
              className={inputClass}
              placeholder="What needs doing?"
            />
          </label>

          <label className={labelClass}>
            Description
            <textarea
              rows={3}
              value={form.description}
              onChange={set('description')}
              className={inputClass}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <fieldset className={labelClass}>
              <legend>Type</legend>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {Object.entries(TYPE_STYLES).map(([value, s]) => {
                  const selected = form.type === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setForm((f) => ({ ...f, type: value }))}
                      className={`flex items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-primary/30 ${selected ? s.active : 'border-zinc-200 text-ink-muted hover:bg-zinc-50'
                        }`}
                    >
                      <s.Icon className="h-3.5 w-3.5" />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className={labelClass}>
              Status
              <select value={form.status} onChange={set('status')} className={inputClass}>
                {STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>

            <label className={labelClass}>
              Assignee
              <select value={form.assignee} onChange={set('assignee')} className={inputClass}>
                {TEAM.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            <label className={labelClass}>
              Due date
              <input
                type="date"
                value={form.dueDate ?? ''}
                onChange={set('dueDate')}
                className={inputClass}
              />
            </label>
          </div>

          {isEdit && (
            <p className="text-xs text-ink-muted">Created {form.createdDate}</p>
          )}
        </div>

        <div className="mt-6 flex items-center justify-between gap-2">
          {isEdit ? (
            confirmingDelete ? (
              <div className="flex items-center gap-2 text-xs text-ink-primary">
                <span>Delete this task? This can't be undone.</span>
                <button
                  type="button"
                  onClick={() => onDelete(task.id)}
                  className="rounded-md bg-red-600 px-2 py-1 font-medium text-white hover:bg-red-700"
                >
                  Delete
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-md px-2 py-1 text-ink-muted hover:bg-zinc-100"
                >
                  Keep
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="rounded-md px-3 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                Delete
              </button>
            )
          ) : (
            <span />
          )}

          {!confirmingDelete && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md px-3 py-2 text-sm text-ink-muted hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-md bg-brand-primary px-3 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                {isEdit ? 'Save' : 'Create'}
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

function TaskCard({ task, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(task)}
      className={`w-full rounded-lg border border-l-4 border-zinc-200 ${typeStyle(task.type).stripe} bg-surface-card p-3 text-left transition-shadow hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-brand-primary/40`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-medium text-ink-primary">{task.title}</h3>
        <TypeBadge type={task.type} />
      </div>
      <p className="mt-2 text-xs text-ink-muted">
        <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-ink-primary">
          @{task.assignee}
        </span>
      </p>
    </button>
  );
}

function Column({ stage, tasks, onOpen }) {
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
          tasks.map((task) => <TaskCard key={task.id} task={task} onOpen={onOpen} />)
        )}
      </div>
    </section>
  );
}

export default function App() {
  const [tasks, setTasks] = useLocalStorage('vibetracker.tasks', SEED_TASKS);

  // null = modal closed; {} = creating; a Task = editing that task.
  const [editing, setEditing] = useState(null);
  const closeModal = useCallback(() => setEditing(null), []);

  const saveTask = (task) => {
    if (task.id) {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, ...task } : t)));
    } else {
      setTasks((prev) => [...prev, { ...task, id: newId(), createdDate: todayISO() }]);
    }
    setEditing(null);
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setEditing(null);
  };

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
        <button
          type="button"
          onClick={() => setEditing({})}
          className="rounded-md bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:ring-offset-2"
        >
          + Task
        </button>
      </header>

      {/* TODO M11 project-deliverables: render the Anchor Board (Presentation / Demo / Report / Documentation) above the board. */}

      <main className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage) => (
          <Column
            key={stage.id}
            stage={stage}
            tasks={tasks.filter((t) => t.status === stage.id)}
            onOpen={setEditing}
          />
        ))}
      </main>

      {editing && (
        <TaskModal
          key={editing.id ?? 'new'}
          task={editing}
          onSave={saveTask}
          onDelete={deleteTask}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
