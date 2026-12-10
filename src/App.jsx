import { useState, useEffect, useCallback, useRef } from 'react';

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
 * @property {string} [updatedAt]      ISO timestamp, set when the task moves to another stage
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

// M7 task-owner — one avatar color per teammate (full class names so Tailwind keeps them).
const TEAM_COLORS = {
  Dahyeon: 'bg-brand-primary text-white',
  Claude: 'bg-orange-500 text-white',
  Antigravity: 'bg-brand-accent text-white',
};

const initials = (name) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** Round initials avatar for a teammate. */
function Avatar({ name, size = 'md' }) {
  const sizes = { sm: 'h-6 w-6 text-[10px]', md: 'h-7 w-7 text-xs', lg: 'h-9 w-9 text-sm' };
  return (
    <span
      title={name}
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizes[size]} ${
        TEAM_COLORS[name] ?? 'bg-zinc-500 text-white'
      }`}
    >
      {initials(name)}
    </span>
  );
}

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
// Seed due dates are relative to today so every due state (M8) shows on a fresh board.
const offsetISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
};

const SEED_TASKS = [
  {
    id: 't1',
    title: 'Set up the Kanban board layout',
    description: 'Render the four columns from STAGES.',
    type: 'feature',
    status: 'done',
    assignee: 'Dahyeon',
    dueDate: offsetISO(-1), // done → neutral, even though it's past due
    createdDate: offsetISO(-2),
  },
  {
    id: 't2',
    title: 'Build the create / edit task modal',
    description: 'Every Task field, opened from "+" or a card click.',
    type: 'feature',
    status: 'in-progress',
    assignee: 'Claude',
    dueDate: offsetISO(0), // due today → warning
    createdDate: offsetISO(-1),
    context: `## Background
- M5 crud-modal: one modal for create + edit, opened from "+" or a card click.

## Constraints
- Every Task field from PRD §5; style per DESIGN.md §4 (max-w-md, rounded-xl).

## Tried so far
- Native confirm() for delete — swapped for an inline confirm step.

## Pick up
- Close on Esc and backdrop click; check keyboard focus order.`,
    contextTool: 'Claude',
    contextUpdatedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(), // 2 h ago
  },
  {
    id: 't3',
    title: 'Fix blank screen on first load',
    description: 'TEAM names were unquoted identifiers.',
    type: 'bug',
    status: 'review',
    assignee: 'Antigravity',
    dueDate: offsetISO(-1), // past due → overdue
    createdDate: offsetISO(-3),
  },
  {
    id: 't4',
    title: 'Add feature vs. bug color coding',
    description: 'Use the DESIGN.md §2 type colors.',
    type: 'feature',
    status: 'todo',
    assignee: 'Dahyeon',
    dueDate: offsetISO(5), // > 2 days out → safe
    createdDate: offsetISO(0),
  },
];

// Today's date as 'YYYY-MM-DD' in the user's local timezone.
const todayISO = () => new Date().toLocaleDateString('en-CA');

/*
 * M8 due-tint — derived purely from status + dueDate (no stored field).
 * A due date has no time, so a task counts as due at the end of that day:
 *   done                      → neutral (always wins, even if it was overdue)
 *   due date before today     → overdue  (alarm)
 *   due today (< 24 h left)   → warning
 *   due tomorrow or later     → safe     (calm)
 *   no due date               → null     (no tint)
 */
const parseISODate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const daysUntil = (dueISO, today) =>
  Math.round((parseISODate(dueISO) - parseISODate(today)) / 86_400_000);

const shortDate = (iso) =>
  parseISODate(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export const DUE_STYLES = {
  safe: {
    card: 'border-zinc-200 bg-surface-card',
    chip: 'bg-due-safe/10 text-green-800',
    dot: 'bg-due-safe',
  },
  warning: {
    card: 'border-due-warning bg-amber-50',
    chip: 'bg-due-warning/20 text-amber-800',
    dot: 'bg-due-warning',
  },
  overdue: {
    card: 'border-due-overdue bg-red-50',
    chip: 'bg-due-overdue text-white',
    dot: 'bg-white',
  },
  neutral: {
    card: 'border-zinc-200 bg-surface-card opacity-70',
    chip: 'bg-zinc-100 text-zinc-500',
    dot: 'bg-due-neutral',
  },
};

/** Returns { state, label } for a task, or null when there's nothing to show. */
function dueInfo({ status, dueDate }, today) {
  if (status === 'done') {
    return { state: 'neutral', label: dueDate ? `Done · was due ${shortDate(dueDate)}` : 'Done' };
  }
  if (!dueDate) return null;
  const days = daysUntil(dueDate, today);
  if (days < 0) return { state: 'overdue', label: `Overdue · ${-days}d` };
  if (days === 0) return { state: 'warning', label: 'Due today' };
  if (days === 1) return { state: 'safe', label: 'Due tomorrow' };
  return { state: 'safe', label: `Due ${shortDate(dueDate)} · ${days}d` };
}

/** Small colored chip describing a task's due state. */
function DueChip({ info }) {
  if (!info) return null;
  const s = DUE_STYLES[info.state];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${s.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {info.label}
    </span>
  );
}

/**
 * Today's date that refreshes on its own: checked every minute and whenever the
 * tab regains focus, so tints flip at midnight without the user doing anything.
 */
function useToday() {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const tick = () => setToday(todayISO()); // same string → React skips the re-render
    const id = setInterval(tick, 60_000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);
  return today;
}

// ISO timestamp → 'YYYY-MM-DD HH:mm' in the user's local timezone.
const formatTimestamp = (iso) => {
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return `${d.toLocaleDateString('en-CA')} ${time}`;
};

const newId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : String(Date.now());

// M9 context — where a task's context was last used (PRD §5 `contextTool`).
export const CONTEXT_TOOLS = ['Claude', 'ChatGPT', 'Cursor', 'Lovable', 'Replit', 'Other'];

// Placeholder briefing that new tasks start with. Markdown, so M10 can paste it as-is.
export const CONTEXT_TEMPLATE = `## Background
- 

## Constraints
- 

## Tried so far
- 

## Pick up
- `;

// ISO timestamp → "just now" / "5 min ago" / "2 h ago" / "3 d ago".
function timeAgo(iso, now) {
  const mins = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/** Current time in ms, refreshed every 30 s so "x ago" hints stay accurate. */
function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function blankTask() {
  return {
    title: '',
    description: '',
    type: 'feature',
    status: 'todo',
    assignee: TEAM[0],
    dueDate: null,
    context: CONTEXT_TEMPLATE,
    contextTool: null,
    contextUpdatedAt: null,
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
function TaskModal({ task, today, onSave, onDelete, onCopy, onClose }) {
  const isEdit = Boolean(task?.id);
  const [form, setForm] = useState(() =>
    isEdit
      ? { context: '', contextTool: null, contextUpdatedAt: null, ...task }
      : { ...blankTask(), ...task },
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const now = useNow();

  // The context text the modal opened with — used to detect edits.
  const originalContext = isEdit ? task.context ?? '' : CONTEXT_TEMPLATE;
  const contextEdited = form.context !== originalContext;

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
    onSave({
      ...form,
      title,
      dueDate: form.dueDate || null,
      contextTool: form.contextTool || null,
      // Stamp automatically whenever the context text was edited.
      contextUpdatedAt: contextEdited ? new Date().toISOString() : form.contextUpdatedAt ?? null,
    });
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
        className={`max-h-[90vh] w-full max-w-md overflow-y-auto rounded-xl border-t-4 ${typeStyle(form.type).topStripe} bg-white p-6 shadow-lg`}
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
              {isEdit ? 'Assignee · hand off to…' : 'Assignee'}
              <span className="mt-1 flex items-center gap-2">
                <Avatar name={form.assignee} />
                <select
                  value={form.assignee}
                  onChange={set('assignee')}
                  className={inputClass.replace('mt-1 ', '')}
                >
                  {TEAM.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </span>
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

          {/* Live preview of the due tint, from the form's current status + due date. */}
          {dueInfo(form, today) && (
            <div>
              <DueChip info={dueInfo(form, today)} />
            </div>
          )}

          {/* M9 context — curated briefing for the next AI teammate (or future you). */}
          <section className="space-y-2 border-t border-zinc-100 pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="task-context" className="text-xs font-semibold text-ink-primary">
                Context
                <span className="ml-1.5 font-normal text-ink-muted">Markdown · briefing for whoever picks this up</span>
              </label>
              <span className="shrink-0 text-[11px] text-ink-muted" aria-live="polite">
                {contextEdited
                  ? 'Edited · saves on Save'
                  : form.contextUpdatedAt
                    ? `Last updated ${timeAgo(form.contextUpdatedAt, now)}`
                    : 'Not updated yet'}
              </span>
            </div>
            <textarea
              id="task-context"
              rows={9}
              value={form.context}
              onChange={set('context')}
              spellCheck={false}
              placeholder="What should the next AI teammate know?"
              className={`${inputClass.replace('mt-1 ', '').replace('text-sm ', '')} font-mono text-xs leading-relaxed`}
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-ink-muted">
                AI tool
                <select
                  value={form.contextTool ?? ''}
                  onChange={set('contextTool')}
                  className="rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
                >
                  <option value="">— optional —</option>
                  {CONTEXT_TOOLS.map((tool) => (
                    <option key={tool} value={tool}>
                      {tool}
                    </option>
                  ))}
                </select>
              </label>
              {!form.context.trim() && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, context: CONTEXT_TEMPLATE }))}
                  className="rounded-md px-2 py-1 text-xs text-brand-accent hover:bg-zinc-100"
                >
                  Insert template
                </button>
              )}
              <CopyContextButton
                onCopy={() => onCopy({ ...form, title: form.title.trim() })}
                className={form.context.trim() ? 'ml-auto' : ''}
              />
            </div>
          </section>

          {isEdit && (
            <div className="space-y-0.5 text-xs text-ink-muted">
              <p>Created {form.createdDate}</p>
              {form.updatedAt && <p>Updated {formatTimestamp(form.updatedAt)}</p>}
            </div>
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

/*
 * M10 copy-prompt — turn a task into a Markdown briefing for any AI chat.
 * Empty template bullets ("- ") and headings with nothing under them are dropped,
 * and the Context's own headings are nested one level under "## Context".
 */
function cleanContext(md) {
  const lines = (md ?? '')
    .split('\n')
    .filter((line) => !/^\s*[-*]\s*$/.test(line)) // empty bullets from the template
    .map((line) => (/^#{1,5}\s/.test(line) ? `#${line}` : line)); // demote headings

  // Drop headings that have no content before the next heading (or the end).
  const kept = lines.filter((line, i) => {
    if (!/^#{1,6}\s/.test(line)) return true;
    for (let j = i + 1; j < lines.length; j++) {
      if (/^#{1,6}\s/.test(lines[j])) return false;
      if (lines[j].trim()) return true;
    }
    return false;
  });

  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function taskToMarkdown(task, today) {
  const stage = STAGES.find((s) => s.id === task.status)?.label ?? task.status;
  const due = task.dueDate
    ? `${task.dueDate}${task.status === 'done' ? '' : ` (${dueInfo(task, today)?.label.toLowerCase()})`}`
    : 'none';
  const context = cleanContext(task.context);

  const lines = [
    `# Task: ${task.title || 'Untitled task'}`,
    '',
    `- **Type:** ${typeStyle(task.type).label}`,
    `- **Status:** ${stage}`,
    `- **Owner:** ${task.assignee}`,
    `- **Due:** ${due}`,
  ];
  if (task.contextUpdatedAt || task.contextTool) {
    const when = task.contextUpdatedAt ? formatTimestamp(task.contextUpdatedAt) : '';
    const where = task.contextTool ? `in ${task.contextTool}` : '';
    lines.push(`- **Context last updated:** ${[when, where].filter(Boolean).join(' ')}`);
  }
  lines.push(
    '',
    '## Description',
    '',
    task.description?.trim() || '_No description yet._',
    '',
    '## Context',
    '',
    context || '_No context yet._',
    '',
    '---',
    '',
    "You're picking up this task. Use the context above, then continue from where it left off.",
  );
  return lines.join('\n');
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback for browsers/contexts without the async Clipboard API.
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  }
}

// Lucide "copy" and "check"
function CopyIcon({ className }) {
  return (
    <svg {...svgProps} className={className}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function CheckIcon({ className }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

/** "Copy Context" button; flips to "Copied" briefly after a successful copy. */
function CopyContextButton({ onCopy, className = '' }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      onClick={async () => {
        if (await onCopy()) {
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setCopied(false), 1500);
        }
      }}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-primary/30 ${
        copied ? 'text-due-safe' : 'text-ink-muted hover:bg-zinc-100 hover:text-brand-accent'
      } ${className}`}
    >
      {copied ? <CheckIcon className="h-3.5 w-3.5" /> : <CopyIcon className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy Context'}
    </button>
  );
}

function TaskCard({ task, today, onOpen, onHandOff, onCopy, highlighted }) {
  const [dragging, setDragging] = useState(false);
  const due = dueInfo(task, today);
  const dueCard = due ? DUE_STYLES[due.state].card : 'border-zinc-200 bg-surface-card';

  return (
    <article
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={`cursor-grab rounded-lg border border-l-4 ${dueCard} ${typeStyle(task.type).stripe} transition active:cursor-grabbing ${
        dragging ? 'rotate-2 opacity-60 shadow-md' : 'hover:shadow-sm'
      } ${highlighted ? 'ring-2 ring-brand-primary ring-offset-1' : ''}`}
    >
      {/* Top area opens the edit modal. */}
      <button
        type="button"
        onClick={() => onOpen(task)}
        className="flex w-full items-start justify-between gap-2 rounded-t-lg p-3 pb-2 text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-primary/40"
      >
        <h3 className="text-sm font-medium text-ink-primary">{task.title}</h3>
        <TypeBadge type={task.type} />
      </button>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-3 pb-2">
        <DueChip info={due} />
        <CopyContextButton onCopy={() => onCopy(task)} className="-mr-1.5 ml-auto" />
      </div>

      {/* Owner + hand-off. */}
      <div className="flex items-center justify-between gap-2 px-3 pb-3">
        <span className="flex shrink-0 items-center gap-2">
          <Avatar name={task.assignee} />
          <span className="text-xs font-medium text-ink-primary">{task.assignee}</span>
        </span>
        <select
          aria-label={`Hand off "${task.title}" to another teammate`}
          value=""
          onChange={(e) => e.target.value && onHandOff(task.id, e.target.value)}
          className="min-w-0 max-w-[7.5rem] cursor-pointer truncate rounded-md border border-transparent bg-transparent py-1 pl-1 pr-0 text-xs text-ink-muted hover:border-zinc-200 hover:bg-zinc-50 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
        >
          <option value="">Hand off to…</option>
          {TEAM.filter((name) => name !== task.assignee).map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}

/**
 * M7 optional strip — what each teammate is currently driving
 * (their In Progress tasks, plus a count of everything still open).
 */
function DrivingStrip({ tasks, onOpen }) {
  return (
    <section aria-label="Who's driving what" className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
      {TEAM.map((name) => {
        const mine = tasks.filter((t) => t.assignee === name);
        const driving = mine.filter((t) => t.status === 'in-progress');
        const open = mine.filter((t) => t.status !== 'done').length;
        return (
          <div
            key={name}
            className="flex items-start gap-3 rounded-lg border border-zinc-200 bg-surface-card p-3"
          >
            <Avatar name={name} size="lg" />
            <div className="min-w-0 flex-1">
              <p className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-ink-primary">{name}</span>
                <span className="text-xs text-ink-muted">{open} open</span>
              </p>
              {driving.length === 0 ? (
                <p className="mt-0.5 text-xs text-ink-muted">Not driving anything right now.</p>
              ) : (
                <ul className="mt-0.5 space-y-0.5">
                  {driving.map((t) => (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => onOpen(t)}
                        className="flex w-full items-center gap-1.5 truncate text-left text-xs text-ink-primary hover:text-brand-accent"
                      >
                        <span className={typeStyle(t.type).text}>●</span>
                        <span className="truncate">{t.title}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/*
 * M11 project-deliverables — the Anchor Board.
 * Four pinned slots (PRD §5 `Anchor`), each holding one URL, saved to localStorage.
 */
export const DEFAULT_ANCHORS = [
  { id: 'presentation', label: 'Presentation', url: null },
  { id: 'demo', label: 'Demo', url: null },
  { id: 'report', label: 'Report', url: null },
  { id: 'documentation', label: 'Documentation', url: null },
];

/**
 * Accepts "example.com/x" or "https://example.com/x"; returns a normalized
 * http(s) URL, '' for empty input, or null if it isn't a usable link.
 */
function normalizeUrl(raw) {
  const value = raw.trim();
  if (!value) return '';
  const withScheme = /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
    return url.href;
  } catch {
    return null;
  }
}

// Lucide "external-link"
function ExternalLinkIcon({ className }) {
  return (
    <svg {...svgProps} className={className}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3" />
    </svg>
  );
}

function AnchorCard({ anchor, onSave }) {
  const [draft, setDraft] = useState(anchor.url ?? '');
  const [invalid, setInvalid] = useState(false);
  const linked = Boolean(anchor.url);

  // Keep the field in sync if the saved value changes elsewhere.
  useEffect(() => setDraft(anchor.url ?? ''), [anchor.url]);

  // Only the Save button stores the link; typing, Enter and clicking away don't.
  const dirty = draft.trim() !== (anchor.url ?? '');

  const save = () => {
    const url = normalizeUrl(draft);
    if (url === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setDraft(url);
    if ((url || null) !== anchor.url) onSave(anchor.id, url || null);
  };

  const inputId = `anchor-${anchor.id}`;

  return (
    <div
      className={`rounded-lg border bg-surface-card p-3 transition-colors ${
        linked ? 'border-brand-accent/40' : 'border-zinc-200'
      }`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
          {/* Status dot: hollow = no link yet, filled = link saved. */}
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full border-2 transition-colors ${
              linked ? 'border-brand-accent bg-brand-accent' : 'border-zinc-300 bg-transparent'
            }`}
            aria-hidden="true"
          />
          {anchor.label}
          <span className="sr-only">{linked ? '(link added)' : '(no link yet)'}</span>
        </label>
        {linked && (
          <a
            href={anchor.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-brand-accent hover:bg-zinc-100"
          >
            Open
            <ExternalLinkIcon className="h-3 w-3" />
          </a>
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          id={inputId}
          type="url"
          inputMode="url"
          value={draft}
          placeholder="Paste a link…"
          aria-invalid={invalid}
          aria-describedby={invalid ? `${inputId}-error` : dirty ? `${inputId}-hint` : undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            if (invalid) setInvalid(false);
          }}
          onKeyDown={(e) => {
            // Esc throws away unsaved typing and restores the saved link.
            if (e.key === 'Escape') {
              setDraft(anchor.url ?? '');
              setInvalid(false);
            }
          }}
          className={`min-w-0 flex-1 truncate rounded-md border bg-white px-2 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
            invalid
              ? 'border-due-overdue focus:ring-due-overdue/30'
              : 'border-zinc-200 focus:border-brand-primary focus:ring-brand-primary/30'
          }`}
        />
        <button
          type="button"
          onClick={save}
          disabled={!dirty}
          className="shrink-0 rounded-md bg-brand-primary px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-brand-primary/40 focus:ring-offset-1 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-ink-muted disabled:hover:opacity-100"
        >
          Save
        </button>
      </div>
      {invalid ? (
        <p id={`${inputId}-error`} className="mt-1 text-[11px] text-due-overdue">
          That doesn't look like a link — try https://…
        </p>
      ) : (
        dirty && (
          <p id={`${inputId}-hint`} className="mt-1 text-[11px] text-ink-muted">
            {draft.trim() ? 'Not saved yet — click Save.' : 'Click Save to remove this link.'}
          </p>
        )
      )}
    </div>
  );
}

function AnchorBoard({ anchors, onSave }) {
  const done = anchors.filter((a) => a.url).length;
  return (
    <section
      aria-label="Project deliverables"
      className="sticky top-0 z-30 -mx-6 mb-6 border-b border-zinc-200 bg-surface-page/95 px-6 py-3 backdrop-blur"
    >
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-primary">Deliverables</h2>
        <span className="text-xs text-ink-muted">
          {done}/{anchors.length} linked
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {anchors.map((anchor) => (
          <AnchorCard key={anchor.id} anchor={anchor} onSave={onSave} />
        ))}
      </div>
    </section>
  );
}

/** Bottom toast with a 200 ms fade (DESIGN.md §7). */
function Toast({ toast }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-ink-primary px-4 py-2 text-sm text-white shadow-lg transition-opacity duration-200 ${
        toast.visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {toast.text}
    </div>
  );
}

function Column({ stage, tasks, today, onOpen, onDropTask, onHandOff, onCopy, highlightedId }) {
  const [isOver, setIsOver] = useState(false);

  return (
    <section
      onDragOver={(e) => {
        e.preventDefault(); // required so the column accepts drops
        e.dataTransfer.dropEffect = 'move';
        if (!isOver) setIsOver(true);
      }}
      onDragLeave={(e) => {
        // Ignore leave events fired when moving between the column's own children.
        if (!e.currentTarget.contains(e.relatedTarget)) setIsOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsOver(false);
        const id = e.dataTransfer.getData('text/plain');
        if (id) onDropTask(id, stage.id);
      }}
      className={`flex min-h-[16rem] flex-col rounded-lg bg-zinc-100/70 p-3 outline-offset-2 ${
        isOver ? 'outline-dashed outline-2 outline-brand-primary' : ''
      }`}
    >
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
          tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              today={today}
              onOpen={onOpen}
              onHandOff={onHandOff}
              onCopy={onCopy}
              highlighted={task.id === highlightedId}
            />
          ))
        )}
      </div>
    </section>
  );
}

export default function App() {
  const [tasks, setTasks] = useLocalStorage('vibetracker.tasks', SEED_TASKS);
  const today = useToday();

  // null = modal closed; {} = creating; a Task = editing that task.
  const [editing, setEditing] = useState(null);
  const closeModal = useCallback(() => setEditing(null), []);

  // Moving a task to a different stage (drag-and-drop or the modal's status
  // dropdown) stamps `updatedAt` with the current time.
  const moveTask = (id, status) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id && t.status !== status
          ? { ...t, status, updatedAt: new Date().toISOString() }
          : t,
      ),
    );
  };

  // M7 — reassignment is acknowledged with a toast + a brief ring on the card.
  const [toast, setToast] = useState({ text: '', visible: false });
  const [highlightedId, setHighlightedId] = useState(null);
  const timers = useRef({});

  const showToast = (text) => {
    clearTimeout(timers.current.toast);
    setToast({ text, visible: true });
    timers.current.toast = setTimeout(() => setToast((t) => ({ ...t, visible: false })), 2500);
  };

  const acknowledgeHandOff = (id, name) => {
    clearTimeout(timers.current.highlight);
    showToast(`Handed off to ${name}. They've got it.`);
    setHighlightedId(id);
    timers.current.highlight = setTimeout(() => setHighlightedId(null), 1500);
  };

  // M10 — copy a task (or the modal's unsaved form) as a Markdown briefing.
  const copyContext = async (task) => {
    const ok = await copyText(taskToMarkdown(task, today));
    showToast(ok ? 'Copied. Paste it into your AI teammate.' : "Couldn't copy — check clipboard permissions.");
    return ok;
  };

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  const handOff = (id, name) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, assignee: name } : t)));
    acknowledgeHandOff(id, name);
  };

  const saveTask = (task) => {
    if (task.id) {
      const before = tasks.find((t) => t.id === task.id);
      setTasks((prev) =>
        prev.map((t) => {
          if (t.id !== task.id) return t;
          const moved = t.status !== task.status;
          return { ...t, ...task, ...(moved && { updatedAt: new Date().toISOString() }) };
        }),
      );
      if (before && before.assignee !== task.assignee) acknowledgeHandOff(task.id, task.assignee);
    } else {
      setTasks((prev) => [...prev, { ...task, id: newId(), createdDate: todayISO() }]);
    }
    setEditing(null);
  };

  const deleteTask = (id) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
    setEditing(null);
  };

  // M11 project-deliverables — always the four slots, in order, even if storage is stale.
  const [storedAnchors, setAnchors] = useLocalStorage('vibetracker.anchors', DEFAULT_ANCHORS);
  const anchors = DEFAULT_ANCHORS.map((d) => ({
    ...d,
    url: (Array.isArray(storedAnchors) && storedAnchors.find((a) => a.id === d.id)?.url) || null,
  }));
  const saveAnchor = (id, url) => {
    setAnchors(anchors.map((a) => (a.id === id ? { ...a, url } : a)));
    showToast(url ? 'Link saved.' : 'Link removed.');
  };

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

      <AnchorBoard anchors={anchors} onSave={saveAnchor} />

      <DrivingStrip tasks={tasks} onOpen={setEditing} />

      <main className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STAGES.map((stage) => (
          <Column
            key={stage.id}
            stage={stage}
            tasks={tasks.filter((t) => t.status === stage.id)}
            onOpen={setEditing}
            today={today}
            onDropTask={moveTask}
            onHandOff={handOff}
            onCopy={copyContext}
            highlightedId={highlightedId}
          />
        ))}
      </main>

      {editing && (
        <TaskModal
          key={editing.id ?? 'new'}
          task={editing}
          today={today}
          onSave={saveTask}
          onDelete={deleteTask}
          onCopy={copyContext}
          onClose={closeModal}
        />
      )}

      <Toast toast={toast} />
    </div>
  );
}
