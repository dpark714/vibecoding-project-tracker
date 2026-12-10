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
// Fixed per person (not themed), so a teammate keeps the same color in every theme.
const TEAM_COLORS = {
  Dahyeon: 'bg-[#4A42DB] text-white',
  Claude: 'bg-orange-500 text-white',
  Antigravity: 'bg-[#0F766E] text-white',
};

const initials = (name) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

/* ---------------------------------------------------------------------------
 * M12 secret-sauce — gamification. Everything is derived from tasks; the only
 * stored facts are `completedAt` / `completedBy`, stamped when a task hits Done.
 * ------------------------------------------------------------------------ */
export const POINTS = { feature: 10, bug: 15, onTime: 5, context: 3, badge: 10 };
const POINTS_PER_LEVEL = 50;
const LEVEL_TITLES = ['Prompt Rookie', 'Vibe Apprentice', 'Flow Builder', 'Ship Captain', 'Vibe Legend'];

/** When and by whom a Done task was finished (older tasks fall back gracefully). */
function completionOf(t) {
  if (t.status !== 'done') return null;
  const at = t.completedAt ?? t.updatedAt ?? `${t.createdDate}T12:00:00`;
  return { at, by: t.completedBy ?? t.assignee };
}

const hasBriefing = (t) => Boolean(t.context) && cleanContext(t.context).length > 0;

/** Points one finished task earns, with the reasons (for toasts and the feed). */
function taskPoints(t, completion = completionOf(t)) {
  if (!completion) return { total: 0, parts: [] };
  const parts = [{ label: t.type === 'bug' ? 'bug closed' : 'feature shipped', pts: POINTS[t.type] ?? POINTS.feature }];
  const finishedOn = new Date(completion.at).toLocaleDateString('en-CA');
  if (t.dueDate && finishedOn <= t.dueDate) parts.push({ label: 'on time', pts: POINTS.onTime });
  if (hasBriefing(t)) parts.push({ label: 'briefing written', pts: POINTS.context });
  return { total: parts.reduce((n, p) => n + p.pts, 0), parts };
}

// Badges are personal milestones: reach the goal once and the badge is yours.
// Everyone can earn every badge; nobody takes one away from someone else.
const BADGES = [
  {
    id: 'bug-slayer',
    name: 'Bug Slayer',
    rule: 'Close 2 bugs',
    goal: 2,
    count: (s) => s.bugs,
    unit: 'bugs closed',
  },
  {
    id: 'speed-runner',
    name: 'Speed Runner',
    rule: 'Finish a task by the day after it was created',
    goal: 1,
    count: (s) => s.quickFinishes,
    unit: 'quick finishes',
  },
  {
    id: 'deadline-hunter',
    name: 'Deadline Hunter',
    rule: 'Finish 2 tasks on or before the due date',
    goal: 2,
    count: (s) => s.onTime,
    unit: 'on time',
  },
  {
    id: 'context-keeper',
    name: 'Context Keeper',
    rule: 'Write a briefing on 2 of your tasks',
    goal: 2,
    count: (s) => s.briefings,
    unit: 'briefings',
  },
  {
    id: 'night-owl',
    name: 'Night Owl',
    rule: 'Finish a task between 10 pm and 5 am',
    goal: 1,
    count: (s) => s.lateFinishes,
    unit: 'late finishes',
  },
];

/** Per-teammate stats, badges, points and levels, plus a feed of recent wins. */
function computeLeaderboard(tasks) {
  const stats = Object.fromEntries(
    TEAM.map((name) => [
      name,
      { name, taskPoints: 0, done: 0, bugs: 0, onTime: 0, briefings: 0, lateFinishes: 0, quickFinishes: 0, badges: [] },
    ]),
  );
  const wins = [];

  for (const t of tasks) {
    if (stats[t.assignee] && hasBriefing(t)) stats[t.assignee].briefings += 1;
    const c = completionOf(t);
    if (!c || !stats[c.by]) continue;
    const s = stats[c.by];
    const pts = taskPoints(t, c);
    s.taskPoints += pts.total;
    s.done += 1;
    if (t.type === 'bug') s.bugs += 1;
    if (pts.parts.some((p) => p.label === 'on time')) s.onTime += 1;
    const at = new Date(c.at);
    if (at.getHours() >= 22 || at.getHours() < 5) s.lateFinishes += 1;
    if (dayOfTimestamp(c.at) <= addDays(t.createdDate, 1)) s.quickFinishes += 1;
    wins.push({ task: t, ...c, points: pts.total });
  }

  // Who has reached each badge so far, and how close everyone else is.
  const holders = {};
  for (const b of BADGES) {
    const people = Object.values(stats).map((s) => ({ name: s.name, count: b.count(s) }));
    const names = people.filter((p) => p.count >= b.goal).map((p) => p.name);
    names.forEach((n) => stats[n].badges.push(b.id));
    holders[b.id] = { names, people };
  }

  const ranking = Object.values(stats)
    .map((s) => {
      const points = s.taskPoints + s.badges.length * POINTS.badge;
      const level = Math.floor(points / POINTS_PER_LEVEL) + 1;
      return {
        ...s,
        points,
        level,
        title: LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)],
        progress: (points % POINTS_PER_LEVEL) / POINTS_PER_LEVEL,
        toNext: POINTS_PER_LEVEL - (points % POINTS_PER_LEVEL),
      };
    })
    .sort((a, b) => b.points - a.points || b.done - a.done || a.name.localeCompare(b.name));

  wins.sort((a, b) => new Date(b.at) - new Date(a.at));
  return { ranking, holders, wins: wins.slice(0, 8) };
}

/* M12 — WIP limits: soft caps per column. Over the cap, the column warns. */
export const WIP_LIMITS = { 'in-progress': 3, review: 2 };

/** Round initials avatar for a teammate. */
function Avatar({ name, size = 'md' }) {
  const sizes = { xs: 'h-5 w-5 text-[9px]', sm: 'h-6 w-6 text-[10px]', md: 'h-7 w-7 text-xs', lg: 'h-9 w-9 text-sm' };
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

  // M12 live collaboration — another window changed this key: take its value.
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== key || e.newValue == null) return;
      try {
        setValue(JSON.parse(e.newValue));
      } catch {
        /* ignore malformed values */
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return [value, setValue];
}

// Seed data shown on first load (before anything is saved to localStorage).
// Seed due dates are relative to today so every due state (M8) shows on a fresh board.
const offsetISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
};

// Local date/time `days` from today at hh:mm, as an ISO timestamp.
const offsetTimeISO = (days, hh, mm) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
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
    completedAt: offsetTimeISO(-1, 16, 20),
    completedBy: 'Dahyeon',
    context: `## Background
- M4 kanban-columns: four columns from STAGES, with mock tasks so the board is never empty.

## Constraints
- Column order and labels come from STAGES only; no hard-coded names.

## Tried so far
- CSS grid with one column per stage; scrolls sideways on narrow screens.

## Pick up
- Done. Reopen only if a stage is added.`,
    contextTool: 'Claude',
    contextUpdatedAt: offsetTimeISO(-1, 16, 15),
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
    context: `## Background
- The app rendered a blank page on first load.

## Constraints
- Keep TEAM as the single list of names used by the board and the hand-off menu.

## Tried so far
- Console showed "ReferenceError: Dahyeon is not defined"; the names were unquoted.
- Quoted every TEAM entry; the board renders again.

## Pick up
- Review the fix and check a fresh browser with empty localStorage.`,
    contextTool: 'Antigravity',
    contextUpdatedAt: offsetTimeISO(-1, 11, 40),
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
    context: `## Background
- M6 type-colors: feature and bug cards need to be told apart at a glance.

## Constraints
- Use the DESIGN.md §2 colors (feature #0091FF, bug #E5484D) everywhere a type shows.

## Tried so far
- 

## Pick up
- Start with the card's left stripe and corner icon, then the modal.`,
  },
  {
    id: 't5',
    title: 'Fix Copy Context wrapping on Done cards',
    description: 'The long due chip pushed the button onto a broken second line.',
    type: 'bug',
    status: 'done',
    assignee: 'Claude',
    dueDate: offsetISO(0),
    createdDate: offsetISO(-1),
    completedAt: offsetTimeISO(0, 1, 30), // a 1:30 am finish → Night Owl
    completedBy: 'Claude',
    context: `## Background
- On Done cards the long "Done · was due" chip pushed the next button onto a broken second line.

## Constraints
- Keep the chip text; don't truncate the date.

## Tried so far
- whitespace-nowrap on the chip and flex-wrap on the row.

## Pick up
- Done. Check again if the card footer gets another button.`,
    contextTool: 'Claude',
    contextUpdatedAt: offsetTimeISO(0, 1, 25),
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
    chip: 'bg-due-safe/15 text-chip-safe',
    dot: 'bg-due-safe',
  },
  warning: {
    card: 'border-due-warning bg-tint-warning',
    chip: 'bg-due-warning/20 text-chip-warning',
    dot: 'bg-due-warning',
  },
  overdue: {
    card: 'border-due-overdue bg-tint-overdue',
    chip: 'bg-due-overdue text-white',
    dot: 'bg-surface-card',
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
export const CONTEXT_TOOLS = ['Claude', 'Antigravity', 'ChatGPT', 'Cursor', 'Lovable', 'Replit', 'Other'];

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
    context: '',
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
    text: 'text-feature',
    chip: 'bg-feature/10 text-feature',
    active: 'border-feature bg-feature/10 text-feature',
  },
  bug: {
    label: 'Bug',
    Icon: BugIcon,
    stripe: 'border-l-bug',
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
  'mt-1 w-full rounded-md border border-zinc-200 bg-surface-card px-3 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30';
const labelClass = 'block text-xs font-medium text-ink-muted';

/**
 * Create / edit modal. `task` is null for create, or an existing Task for edit.
 */
/** Red asterisk after a required field's label. */
function RequiredMark() {
  return (
    <span className="ml-0.5 text-due-overdue" aria-hidden="true">
      *
    </span>
  );
}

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
  const originalContext = isEdit ? task.context ?? '' : '';
  const contextEdited = form.context !== originalContext;

  // Close on Esc.
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));
  // Required text fields: spaces alone don't count as filled in.
  const setRequiredText = (field) => (e) => {
    e.target.setCustomValidity(e.target.value.trim() ? '' : 'Please fill out this field.');
    set(field)(e);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();
    if (!title || !description) return;
    onSave({
      ...form,
      title,
      description,
      dueDate: form.dueDate || null,
      contextTool: form.contextTool || null,
      // Stamp automatically whenever the context text was edited.
      contextUpdatedAt: contextEdited ? new Date().toISOString() : form.contextUpdatedAt ?? null,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        className={`flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-l-4 border-zinc-200 ${typeStyle(form.type).stripe} bg-surface-card shadow-lg`}
      >
        {/* Same left accent as the card. Scrolling happens inside, so the scrollbar stays within the rounded edge. */}
        <div className="min-h-0 overflow-y-auto p-6">
        <div className="mb-4 flex items-center gap-2">
          <TypeBadge type={form.type} />
          <h2 id="task-modal-title" className="text-base font-semibold text-ink-primary">
            {isEdit ? 'Edit task' : 'New task'}
          </h2>
          <p className="ml-auto text-xs text-ink-muted">
            <RequiredMark /> Required
          </p>
        </div>

        <div className="space-y-3">
          <label className={labelClass}>
            Title<RequiredMark />
            <input
              autoFocus
              required
              value={form.title}
              onChange={setRequiredText('title')}
              className={inputClass}
              placeholder="What needs doing?"
            />
          </label>

          <label className={labelClass}>
            Description<RequiredMark />
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={setRequiredText('description')}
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
                      className={`rounded-md border px-2 py-2 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-brand-primary/30 ${selected ? s.active : 'border-zinc-200 text-ink-muted hover:bg-zinc-50'
                        }`}
                    >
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
                  className="rounded-md border border-zinc-200 bg-surface-card px-2 py-1 text-xs text-ink-primary focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
                >
                  <option value="">— optional —</option>
                  {CONTEXT_TOOLS.map((tool) => (
                    <option key={tool} value={tool}>
                      {tool}
                    </option>
                  ))}
                </select>
              </label>
              <span className="flex items-center gap-1">
                {!form.context.trim() ? (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, context: CONTEXT_TEMPLATE }))}
                    className="rounded-md px-2 py-1 text-xs text-brand-accent hover:bg-zinc-100"
                  >
                    Insert template
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, context: '' }))}
                    title="Empty the context field. Cancel still keeps the saved version."
                    className="rounded-md px-2 py-1 text-xs text-ink-muted hover:bg-zinc-100 hover:text-chip-overdue"
                  >
                    Reset
                  </button>
                )}
                <CopyContextButton onCopy={() => onCopy({ ...form, title: form.title.trim() })} />
              </span>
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
                className="rounded-md px-3 py-2 text-sm text-red-600 hover:bg-tint-overdue"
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

function TaskCard({ task, today, onOpen, onHandOff, highlighted }) {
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
      // Clicking anywhere on the card opens it, except on its own controls (hand-off).
      onClick={(e) => {
        if (!e.target.closest('button, select, a')) onOpen(task);
      }}
      className={`cursor-pointer rounded-lg border border-l-4 ${dueCard} ${typeStyle(task.type).stripe} transition active:cursor-grabbing ${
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

      {due && (
        <div className="px-3 pb-2">
          <DueChip info={due} />
        </div>
      )}

      {/* Owner + hand-off. */}
      <div className="flex items-center justify-between gap-1.5 px-3 pb-3">
        <span className="flex shrink-0 items-center gap-1.5">
          <Avatar name={task.assignee} size="sm" />
          <span className="text-xs font-medium text-ink-primary">{task.assignee}</span>
        </span>
        <select
          aria-label={`Hand off "${task.title}" to another teammate`}
          value=""
          onChange={(e) => e.target.value && onHandOff(task.id, e.target.value)}
          className="min-w-0 max-w-[7.5rem] cursor-pointer truncate rounded-md border border-transparent bg-transparent py-1 pl-1 pr-0 text-xs text-ink-muted hover:border-zinc-200 hover:bg-zinc-50 focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
        >
          <option value="">Hand off</option>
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
    <section id="team" aria-labelledby="team-title" className="scroll-mt-20">
      <SectionHeader id="team-title" title="Team" meta="What each teammate is driving right now" />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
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
      </div>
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
          className={`min-w-0 flex-1 truncate rounded-md border bg-surface-card px-2 py-1.5 text-xs text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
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
    <section id="deliverables" aria-labelledby="deliverables-title" className="scroll-mt-20">
      <SectionHeader id="deliverables-title" title="Deliverables" meta={`${done} of ${anchors.length} linked`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {anchors.map((anchor) => (
          <AnchorCard key={anchor.id} anchor={anchor} onSave={onSave} />
        ))}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * App shell — sidebar navigation + top bar.
 * ------------------------------------------------------------------------ */

// Lucide icons used by the shell.
const UsersIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const SearchIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);
const MenuIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <line x1="4" x2="20" y1="12" y2="12" />
    <line x1="4" x2="20" y1="6" y2="6" />
    <line x1="4" x2="20" y1="18" y2="18" />
  </svg>
);
const CloseIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M18 6 6 18" />
    <path d="m6 6 12 12" />
  </svg>
);
const PlusIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M5 12h14" />
    <path d="M12 5v14" />
  </svg>
);

// Lucide icons used by M12 (leaderboard, WIP, themes).
const TrophyIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
  </svg>
);
const ZapIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
  </svg>
);
const TargetIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);
const BookIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);
const MoonIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
  </svg>
);
const AlertIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </svg>
);

const BADGE_ICONS = {
  'bug-slayer': BugIcon,
  'speed-runner': ZapIcon,
  'deadline-hunter': TargetIcon,
  'context-keeper': BookIcon,
  'night-owl': MoonIcon,
};


/** Section heading used by every block on the page. */
function SectionHeader({ id, title, meta, children }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <div className="flex items-baseline gap-3">
        <h2 id={id} className="font-display text-base font-semibold tracking-tight text-ink-primary">
          {title}
        </h2>
        {meta && <span className="text-xs text-ink-muted">{meta}</span>}
      </div>
      {children}
    </div>
  );
}

/** DESIGN.md §6 wordmark: "grabIT" in Geist semibold with a small brand-accent dot. */
function Wordmark() {
  return (
    <span className="font-display text-lg font-semibold tracking-tight text-ink-primary">
      grabIT
      <span className="ml-0.5 inline-block h-1.5 w-1.5 rounded-full bg-brand-accent align-baseline" aria-hidden="true" />
    </span>
  );
}

const navItemClass = (active) =>
  `flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 ${
    active
      ? 'bg-surface-card font-medium text-ink-primary shadow-sm ring-1 ring-zinc-200'
      : 'text-ink-muted hover:bg-zinc-200/50 hover:text-ink-primary'
  }`;

/* ---------------------------------------------------------------------------
 * M12 — live collaboration. Every window open on the tracker in this browser
 * joins one BroadcastChannel: they see each other's cursors and clicks live,
 * and task changes sync through the localStorage `storage` event.
 * (No backend, per PRD §12. A hosted channel could replace this later.)
 * ------------------------------------------------------------------------ */
const LIVE_COLORS = ['#E5484D', '#0091FF', '#30A46C', '#F5A524', '#8E4EC6', '#12A594', '#D6409F'];
const GUEST_NAMES = ['Otter', 'Falcon', 'Lynx', 'Panda', 'Koala', 'Heron', 'Fox', 'Orca'];

/** Per-window state (sessionStorage), so two windows can be two different people. */
function useSessionState(key, init) {
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key);
      if (raw != null) return JSON.parse(raw);
    } catch {
      /* ignore */
    }
    return typeof init === 'function' ? init() : init;
  });
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* ignore */
    }
  }, [key, value]);
  return [value, setValue];
}

function usePresence(name) {
  const [self] = useSessionState('grabit.live.self', () => ({
    id: newId(),
    color: LIVE_COLORS[Math.floor(Math.random() * LIVE_COLORS.length)],
  }));
  const [peers, setPeers] = useState({});
  const [ripples, setRipples] = useState([]);
  const channel = useRef(null);
  const nameRef = useRef(name);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const ch = new BroadcastChannel('grabit-live');
    channel.current = ch;
    const post = (msg) => ch.postMessage({ id: self.id, color: self.color, name: nameRef.current, ...msg });

    ch.onmessage = ({ data }) => {
      if (!data || data.id === self.id) return;
      if (data.type === 'leave') {
        setPeers(({ [data.id]: _gone, ...rest }) => rest);
        return;
      }
      setPeers((prev) => ({
        ...prev,
        [data.id]: {
          ...prev[data.id],
          id: data.id,
          name: data.name,
          color: data.color,
          last: Date.now(),
          ...(data.type === 'move' && { x: data.x, y: data.y }),
        },
      }));
      if (data.type === 'hello') post({ type: 'here' }); // let the newcomer see us right away
      if (data.type === 'click') {
        const key = `${data.id}-${Date.now()}`;
        setRipples((r) => [...r, { key, x: data.x, y: data.y, color: data.color, name: data.name }]);
        setTimeout(() => setRipples((r) => r.filter((rp) => rp.key !== key)), 750);
      }
    };

    post({ type: 'hello' });
    const heartbeat = setInterval(() => post({ type: 'here' }), 2000);
    const prune = setInterval(
      () =>
        setPeers((prev) =>
          Object.fromEntries(Object.entries(prev).filter(([, p]) => Date.now() - p.last < 6000)),
        ),
      2000,
    );

    let frame = 0;
    let pending = null;
    const onMove = (e) => {
      pending = { x: e.pageX, y: e.pageY };
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          post({ type: 'move', ...pending });
        });
      }
    };
    const onOut = (e) => {
      if (!e.relatedTarget) post({ type: 'move', x: null, y: null });
    };
    const onDown = (e) => post({ type: 'click', x: e.pageX, y: e.pageY });
    const onHide = () => post({ type: 'leave' });

    window.addEventListener('mousemove', onMove);
    document.addEventListener('mouseout', onOut);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('pagehide', onHide);
    return () => {
      post({ type: 'leave' });
      clearInterval(heartbeat);
      clearInterval(prune);
      cancelAnimationFrame(frame);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseout', onOut);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pagehide', onHide);
      ch.close();
      channel.current = null;
    };
  }, [self.id, self.color]);

  // Tell everyone when this window's display name changes.
  useEffect(() => {
    nameRef.current = name;
    channel.current?.postMessage({ id: self.id, color: self.color, name, type: 'here' });
  }, [name, self.id, self.color]);

  return { self, peers: Object.values(peers), ripples };
}

/** Other people's cursors and click ripples, drawn in page coordinates. */
function LiveLayer({ peers, ripples }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-[70] overflow-hidden" aria-hidden="true">
      {peers
        .filter((p) => p.x != null && p.y != null)
        .map((p) => (
          <div
            key={p.id}
            className="absolute left-0 top-0 transition-transform duration-75 ease-linear"
            style={{ transform: `translate(${p.x}px, ${p.y}px)` }}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" className="drop-shadow">
              <path d="M2 2 L16 8 L9.5 9.5 L8 16 Z" fill={p.color} stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <span
              className="ml-3 -mt-1 inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium text-white shadow"
              style={{ backgroundColor: p.color }}
            >
              {p.name}
            </span>
          </div>
        ))}
      {ripples.map((r) => (
        <span
          key={r.key}
          className="click-ripple absolute h-10 w-10 rounded-full border-2"
          style={{ left: r.x, top: r.y, borderColor: r.color, backgroundColor: `${r.color}22` }}
        />
      ))}
    </div>
  );
}

/** Who else is here — avatars in the top bar. */
function PresenceStack({ self, peers, viewer }) {
  const everyone = [{ id: self.id, name: viewer, color: self.color, you: true }, ...peers];
  const label = peers.length ? `${everyone.length} here` : 'Just you';
  return (
    <div className="hidden items-center gap-2 md:flex" title={everyone.map((p) => (p.you ? `${p.name} (you)` : p.name)).join(', ')}>
      <span className="flex -space-x-1.5">
        {everyone.slice(0, 5).map((p) => (
          <span
            key={p.id}
            className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-semibold text-white ring-2 ring-surface-page"
            style={{ backgroundColor: p.color }}
          >
            {initials(p.name)}
          </span>
        ))}
      </span>
      <span className="flex items-center gap-1.5 text-xs text-ink-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${peers.length ? 'bg-due-safe' : 'bg-zinc-400'}`} />
        {label}
      </span>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * M12 — themes.
 * ------------------------------------------------------------------------ */
export const THEMES = [
  { id: 'calm', label: 'Calm' },
  { id: 'sunny', label: 'Light' },
  { id: 'night-owl', label: 'Dark' },
];

function ThemeSwitcher({ theme, onTheme }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-200/60 p-1">
        {THEMES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={theme === id}
            onClick={() => onTheme(id)}
            title={label}
            className={`whitespace-nowrap rounded-md px-0 py-1.5 text-[11px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 ${
              theme === id ? 'bg-surface-card font-medium text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Sidebar({
  open,
  onClose,
  active,
  onNavigate,
  tasks,
  anchors,
  assignee,
  onFilter,
  theme,
  onTheme,
}) {
  const openTasks = tasks.filter((t) => t.status !== 'done');

  return (
    <>
      {/* Backdrop for the slide-in sidebar on narrow screens. */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/50 transition-opacity lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        aria-hidden="true"
      />
      <aside
        aria-label="Sidebar"
        className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col overflow-y-auto border-r border-zinc-200 bg-surface-sidebar transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center justify-between px-5">
          {/* The wordmark doubles as "home": back to the board from anywhere. */}
          <button
            type="button"
            onClick={() => onNavigate('board')}
            aria-label="grabIT — go to the board"
            className="rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
          >
            <Wordmark />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-ink-muted hover:bg-zinc-200/60 lg:hidden"
            aria-label="Close sidebar"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>


        <div className="mt-2 px-3">
          <p className="px-2.5 pb-1.5 text-xs font-medium text-ink-muted">Filter by teammate</p>
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => onFilter(null)}
              aria-pressed={assignee === null}
              className={navItemClass(assignee === null)}
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-200 text-ink-muted">
                <UsersIcon className="h-3 w-3" />
              </span>
              <span className="flex-1">Everyone</span>
              <span className="text-xs tabular-nums text-ink-muted">{openTasks.length}</span>
            </button>
            {TEAM.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => onFilter(assignee === name ? null : name)}
                aria-pressed={assignee === name}
                className={navItemClass(assignee === name)}
              >
                <Avatar name={name} size="xs" />
                <span className="flex-1">{name}</span>
                <span className="text-xs tabular-nums text-ink-muted">
                  {openTasks.filter((t) => t.assignee === name).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 px-3">
          <p className="px-2.5 pb-1.5 text-xs font-medium text-ink-muted">Deliverables</p>
          <ul className="space-y-0.5">
            {anchors.map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => onNavigate('deliverables')}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1 text-left text-sm text-ink-muted hover:bg-zinc-200/50 hover:text-ink-primary"
                >
                  <span
                    className={`h-2 w-2 rounded-full border-2 ${
                      a.url ? 'border-brand-accent bg-brand-accent' : 'border-zinc-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="flex-1">{a.label}</span>
                  <span className="sr-only">{a.url ? 'linked' : 'not linked yet'}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 border-t border-zinc-200 px-3 pt-4">
          <button
            type="button"
            onClick={() => onNavigate('leaderboard')}
            aria-current={active === 'leaderboard' ? 'page' : undefined}
            className={navItemClass(active === 'leaderboard')}
          >
            <TrophyIcon className="h-4 w-4 shrink-0" />
            <span className="flex-1">Leaderboard</span>
          </button>
        </div>

        <div className="mt-auto space-y-4 px-3 pb-4 pt-6">
          <div className="px-2.5">
            <ThemeSwitcher theme={theme} onTheme={onTheme} />
          </div>
          <p className="px-2.5 text-xs leading-relaxed text-ink-muted">Everything is saved in this browser.</p>
        </div>
      </aside>
    </>
  );
}

function TopBar({ title, onMenu, query, onQuery, searchRef, onNewTask, showSearch, presence }) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-zinc-200 bg-surface-page/90 px-4 backdrop-blur sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="-ml-1 rounded-md p-1.5 text-ink-muted hover:bg-zinc-200/60 lg:hidden"
        aria-label="Open sidebar"
      >
        <MenuIcon className="h-5 w-5" />
      </button>
      <h1 className="font-display text-[15px] font-semibold tracking-tight text-ink-primary">{title}</h1>

      <div className="ml-auto flex items-center gap-3">
        {presence}
        <label className={`relative ${showSearch ? 'hidden sm:block' : 'hidden'}`}>
          <span className="sr-only">Search tasks</span>
          <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && onQuery('')}
            placeholder="Search tasks"
            className="w-56 rounded-md border border-zinc-200 bg-surface-card py-1.5 pl-8 pr-8 text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/30"
          />
          {!query && (
            <kbd className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-zinc-200 px-1 font-mono text-[10px] text-ink-muted">
              /
            </kbd>
          )}
        </label>
        <button
          type="button"
          onClick={onNewTask}
          className="inline-flex items-center gap-1.5 rounded-md bg-brand-primary px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 focus-visible:ring-offset-2"
        >
          <PlusIcon className="h-4 w-4" />
          Task
        </button>
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------------------
 * M12 — Leaderboard view.
 * ------------------------------------------------------------------------ */
function BadgeChip({ id }) {
  const badge = BADGES.find((b) => b.id === id);
  const Icon = BADGE_ICONS[id];
  return (
    <span
      title={badge.rule}
      className="inline-flex items-center gap-1 rounded-full bg-brand-primary/10 px-2 py-0.5 text-[11px] font-medium text-brand-primary"
    >
      <Icon className="h-3 w-3" />
      {badge.name}
    </span>
  );
}

function Leaderboard({ tasks, now, onOpen, me, onMe }) {
  const { ranking, holders, wins } = computeLeaderboard(tasks);
  const anyPoints = ranking.some((r) => r.points > 0);

  return (
    <div className="space-y-10">
      <section aria-labelledby="ranking-title">
        <SectionHeader id="ranking-title" title="Ranking" meta="Points from finished tasks and badges" />
        {!anyPoints && (
          <p className="mb-3 rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-ink-muted">
            No points yet. Drag a task into Done to put the first name on the board.
          </p>
        )}
        <ol className="space-y-2">
          {ranking.map((r, i) => {
            const first = i === 0 && anyPoints;
            return (
              <li
                key={r.name}
                className={`flex flex-wrap items-center gap-4 rounded-lg border bg-surface-card px-4 ${
                  first ? 'border-brand-primary/50 py-5 ring-1 ring-brand-primary/20' : 'border-zinc-200 py-3'
                }`}
              >
                <span
                  className={`w-6 text-center font-display font-semibold tabular-nums ${
                    first ? 'text-2xl text-brand-primary' : 'text-base text-ink-muted'
                  }`}
                >
                  {i + 1}
                </span>
                <Avatar name={r.name} size={first ? 'lg' : 'md'} />
                <div className="min-w-[10rem] flex-1">
                  <p className="flex items-center gap-2">
                    <span className={`font-semibold text-ink-primary ${first ? 'text-base' : 'text-sm'}`}>{r.name}</span>
                    {first && <TrophyIcon className="h-4 w-4 text-brand-accent" />}
                  </p>
                  <p className="text-xs text-ink-muted">
                    Level {r.level} {r.title}, {r.toNext} pts to level {r.level + 1}
                  </p>
                  <div
                    className="mt-1.5 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-zinc-200"
                    role="progressbar"
                    aria-label={`${r.name}'s progress to level ${r.level + 1}`}
                    aria-valuemin={0}
                    aria-valuemax={POINTS_PER_LEVEL}
                    aria-valuenow={POINTS_PER_LEVEL - r.toNext}
                  >
                    <div className="h-full rounded-full bg-brand-primary" style={{ width: `${r.progress * 100}%` }} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.badges.map((id) => (
                    <BadgeChip key={id} id={id} />
                  ))}
                </div>
                <div className="ml-auto text-right">
                  <p className={`font-display font-semibold tabular-nums text-ink-primary ${first ? 'text-3xl' : 'text-xl'}`}>
                    {r.points}
                    <span className="ml-1 text-xs font-normal text-ink-muted">pts</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {r.done} done, {r.bugs} bug{r.bugs === 1 ? '' : 's'}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="badges-title">
        <SectionHeader
          id="badges-title"
          title={me ? 'Your badges' : 'Badges'}
          meta={
            me
              ? `${BADGES.filter((b) => holders[b.id].names.includes(me)).length} of ${BADGES.length} earned so far. Each one is worth ${POINTS.badge} points.`
              : `Milestones you reach and keep. Each one is worth ${POINTS.badge} points.`
          }
        >
          {me && (
            <span className="flex items-center gap-2 text-xs text-ink-muted">
              <Avatar name={me} size="xs" />
              {me}
              <button
                type="button"
                onClick={() => onMe(null)}
                className="rounded px-1 font-medium text-brand-accent hover:bg-zinc-200/60"
              >
                Not you?
              </button>
            </span>
          )}
        </SectionHeader>
        {!me ? (
          <div className="max-w-xl rounded-lg border border-zinc-200 bg-surface-card p-4">
            <WhoAreYou prompt="Who are you? Pick yourself to see the badges you've earned and how close you are to the rest." onPick={onMe} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {BADGES.map((b) => {
              const Icon = BADGE_ICONS[b.id];
              const mine = holders[b.id].people.find((p) => p.name === me) ?? { count: 0 };
              const earned = mine.count >= b.goal;
              const shown = Math.min(mine.count, b.goal);
              return (
                <div
                  key={b.id}
                  className={`rounded-lg border bg-surface-card p-4 ${earned ? 'border-brand-primary/40' : 'border-zinc-200'}`}
                >
                  <span
                    className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-lg ${
                      earned ? 'bg-brand-primary text-white' : 'bg-zinc-100 text-ink-muted'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <p className={`text-sm font-semibold ${earned ? 'text-ink-primary' : 'text-ink-muted'}`}>{b.name}</p>
                  <p className="mb-3 text-xs text-ink-muted">{b.rule}</p>
                  {earned ? (
                    <p className="text-xs font-medium text-chip-safe">Earned</p>
                  ) : (
                    <div>
                      <div
                        className="h-1.5 overflow-hidden rounded-full bg-zinc-200"
                        role="progressbar"
                        aria-label={`${b.name} progress`}
                        aria-valuemin={0}
                        aria-valuemax={b.goal}
                        aria-valuenow={shown}
                      >
                        <div className="h-full rounded-full bg-brand-primary" style={{ width: `${(shown / b.goal) * 100}%` }} />
                      </div>
                      <p className="mt-1.5 text-xs tabular-nums text-ink-muted">
                        {shown} of {b.goal} {b.unit}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="wins-title">
          <SectionHeader id="wins-title" title="Recent wins" />
          {wins.length === 0 ? (
            <p className="text-sm text-ink-muted">Finished tasks show up here with the points they earned.</p>
          ) : (
            <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-surface-card">
              {wins.map((w) => {
                const { Icon: TypeIcon, text } = typeStyle(w.task.type);
                return (
                  <li key={w.task.id}>
                    <button
                      type="button"
                      onClick={() => onOpen(w.task)}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-zinc-50"
                    >
                      <Avatar name={w.by} size="sm" />
                      <span className="min-w-0 flex-1 truncate text-sm text-ink-primary">
                        <span className="font-medium">{w.by}</span> finished {w.task.title}
                      </span>
                      <TypeIcon className={`h-3.5 w-3.5 shrink-0 ${text}`} />
                      <span className="w-12 shrink-0 text-right text-sm font-semibold tabular-nums text-brand-primary">
                        +{w.points}
                      </span>
                      <span className="w-20 shrink-0 text-right text-xs text-ink-muted">{timeAgo(w.at, now)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-labelledby="rules-title">
          <SectionHeader id="rules-title" title="How points work" />
          <dl className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 bg-surface-card text-sm">
            {[
              ['Ship a feature', POINTS.feature],
              ['Close a bug', POINTS.bug],
              ['Finish by the due date', POINTS.onTime],
              ['Leave a written briefing', POINTS.context],
              ['Earn a badge', POINTS.badge],
            ].map(([label, pts]) => (
              <div key={label} className="flex items-center justify-between px-4 py-2">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="font-semibold tabular-nums text-ink-primary">+{pts}</dd>
              </div>
            ))}
            <p className="px-4 py-2.5 text-xs leading-relaxed text-ink-muted">
              Every {POINTS_PER_LEVEL} points is a new level. Points go to whoever owned the task when it reached
              Done, and come back off if it leaves Done.
            </p>
          </dl>
        </section>
      </div>
    </div>
  );
}

/** One short confetti burst from the bottom of the screen (skipped with reduced motion). */
function burstConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const styles = getComputedStyle(document.documentElement);
  const colors = [
    `rgb(${styles.getPropertyValue('--brand-primary')})`,
    `rgb(${styles.getPropertyValue('--brand-accent')})`,
    '#0091FF',
    '#F5A524',
    '#30A46C',
  ];
  for (let i = 0; i < 36; i++) {
    const el = document.createElement('span');
    el.className = 'confetti-piece';
    el.style.left = `${window.innerWidth / 2 + (Math.random() - 0.5) * 120}px`;
    el.style.top = `${window.innerHeight - 90}px`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--dx', `${(Math.random() - 0.5) * 520}px`);
    el.style.setProperty('--dy', `${-180 - Math.random() * 320}px`);
    el.style.setProperty('--rot', `${(Math.random() - 0.5) * 720}deg`);
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }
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

function Column({ stage, tasks, wipCount, today, onOpen, onDropTask, onHandOff, highlightedId }) {
  const [isOver, setIsOver] = useState(false);
  const limit = WIP_LIMITS[stage.id];
  const wip = !limit ? null : wipCount > limit ? 'over' : wipCount === limit ? 'at' : 'ok';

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
      className={`flex min-h-[16rem] flex-col rounded-lg bg-zinc-100/70 p-2.5 outline-offset-2 ${
        isOver ? 'outline-dashed outline-2 outline-brand-primary' : ''
      } ${wip === 'over' ? 'ring-1 ring-due-overdue/50' : ''}`}
    >
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-primary">
          {stage.label}
        </h2>
        <span
          title={limit ? `${tasks.length} cards shown · team WIP limit ${limit} (${wipCount} in this stage)` : `${tasks.length} cards`}
          className={`inline-flex items-center gap-1 text-xs tabular-nums ${
            wip === 'over' ? 'font-semibold text-chip-overdue' : wip === 'at' ? 'font-medium text-chip-warning' : 'text-ink-muted'
          }`}
        >
          {wip === 'over' || wip === 'at' ? <AlertIcon className="h-3.5 w-3.5" /> : null}
          {tasks.length}
        </span>
      </header>
      {wip === 'over' && (
        <p
          role="status"
          className="mb-2 flex items-start gap-1.5 rounded-md bg-tint-overdue px-2 py-1.5 text-[11px] leading-snug text-chip-overdue ring-1 ring-due-overdue/30"
        >
          <AlertIcon className="mt-px h-3.5 w-3.5 shrink-0" />
          Over the WIP limit ({wipCount}/{limit}). Finish or hand off a task before starting another.
        </p>
      )}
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
              highlighted={task.id === highlightedId}
            />
          ))
        )}
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------------------
 * Calendar views — the same tasks laid out by due date, a week or a month at a
 * time. Drag a task onto another day to move its due date.
 * ------------------------------------------------------------------------ */
const toISODate = (date) => date.toLocaleDateString('en-CA');
const addDays = (iso, n) => {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
};
/** Monday of the week containing `iso`. */
const startOfWeek = (iso) => addDays(iso, -((parseISODate(iso).getDay() + 6) % 7));
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTH_CAP = 3; // tasks shown per day in month view before "+N more"

const ChevronIcon = ({ className }) => (
  <svg {...svgProps} className={className}>
    <path d="m15 18-6-6 6-6" />
  </svg>
);

export const BOARD_VIEWS = [
  { id: 'board', label: 'Board' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

function ViewSwitcher({ view, onView }) {
  return (
    <div role="radiogroup" aria-label="Board view" className="inline-flex gap-0.5 rounded-lg bg-zinc-200/60 p-0.5">
      {BOARD_VIEWS.map(({ id, label }) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={view === id}
          onClick={() => onView(id)}
          className={`rounded-md px-3 py-1 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 ${
            view === id ? 'bg-surface-card font-medium text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function CalendarTask({ task, today, compact, onOpen }) {
  const due = dueInfo(task, today);
  const tint = due ? DUE_STYLES[due.state].card : 'border-zinc-200 bg-surface-card';
  const stage = STAGES.find((s) => s.id === task.status);
  return (
    <button
      type="button"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', task.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={() => onOpen(task)}
      title={`${task.title} — ${task.assignee}, ${stage?.label ?? task.status}`}
      className={`block w-full rounded-md border border-l-4 ${tint} ${typeStyle(task.type).stripe} text-left transition hover:shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40 ${
        compact ? 'px-1.5 py-1' : 'px-2 py-1.5'
      }`}
    >
      <span className="flex items-center gap-1.5">
        <Avatar name={task.assignee} size="xs" />
        <span
          className={`min-w-0 flex-1 text-xs font-medium text-ink-primary ${
            compact ? 'truncate' : 'line-clamp-2'
          } ${task.status === 'done' ? 'line-through decoration-zinc-400' : ''}`}
        >
          {task.title}
        </span>
      </span>
      {!compact && <span className="mt-1 block text-[11px] text-ink-muted">{stage?.label}</span>}
    </button>
  );
}

function CalendarView({ mode, tasks, today, onOpen, onReschedule, onShowWeek }) {
  const [cursor, setCursor] = useState(today);
  const [overDay, setOverDay] = useState(null);

  const cursorDate = parseISODate(cursor);
  const monthStart = toISODate(new Date(cursorDate.getFullYear(), cursorDate.getMonth(), 1));
  const monthEnd = toISODate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + 1, 0));
  const first = mode === 'week' ? startOfWeek(cursor) : startOfWeek(monthStart);
  const dayCount = mode === 'week' ? 7 : Math.round((parseISODate(addDays(startOfWeek(monthEnd), 7)) - parseISODate(first)) / 86_400_000);
  const days = Array.from({ length: dayCount }, (_, i) => addDays(first, i));

  const step = (dir) => {
    if (mode === 'week') setCursor(addDays(cursor, dir * 7));
    else setCursor(toISODate(new Date(cursorDate.getFullYear(), cursorDate.getMonth() + dir, 1)));
  };

  const fmt = (iso, opts) => parseISODate(iso).toLocaleDateString('en-GB', opts);
  const rangeLabel =
    mode === 'week'
      ? `${fmt(days[0], { day: 'numeric', month: 'short' })} – ${fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`
      : fmt(monthStart, { month: 'long', year: 'numeric' });

  const byDay = {};
  for (const t of tasks) if (t.dueDate) (byDay[t.dueDate] ??= []).push(t);
  const undated = tasks.filter((t) => !t.dueDate);
  const inRange = days.reduce((n, d) => n + (byDay[d]?.length ?? 0), 0);

  const navBtn =
    'inline-flex h-7 items-center justify-center rounded-md px-2 text-xs text-ink-muted ring-1 ring-zinc-200 hover:bg-zinc-100 hover:text-ink-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40';

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => step(-1)} className={navBtn} aria-label={`Previous ${mode}`}>
          <ChevronIcon className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={() => setCursor(today)} className={navBtn}>
          Today
        </button>
        <button type="button" onClick={() => step(1)} className={navBtn} aria-label={`Next ${mode}`}>
          <ChevronIcon className="h-3.5 w-3.5 rotate-180" />
        </button>
        <h3 className="ml-1 font-display text-sm font-semibold text-ink-primary" aria-live="polite">
          {rangeLabel}
        </h3>
        <span className="text-xs text-ink-muted">
          {inRange === 0 ? 'Nothing due' : `${inRange} ${inRange === 1 ? 'task' : 'tasks'}`}
        </span>
      </div>

      <div className="-mx-1 overflow-x-auto px-1 pb-2">
        <div className="grid min-w-[720px] grid-cols-7 gap-px overflow-hidden rounded-lg bg-zinc-200 ring-1 ring-zinc-200">
          {WEEKDAYS.map((d) => (
            <div key={d} className="bg-zinc-100 px-2 py-1.5 text-[11px] font-medium text-ink-muted">
              {d}
            </div>
          ))}
          {days.map((iso) => {
            const list = byDay[iso] ?? [];
            const outside = mode === 'month' && (iso < monthStart || iso > monthEnd);
            const isToday = iso === today;
            const shown = mode === 'month' ? list.slice(0, MONTH_CAP) : list;
            const hidden = list.length - shown.length;
            return (
              <div
                key={iso}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (overDay !== iso) setOverDay(iso);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setOverDay(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setOverDay(null);
                  const id = e.dataTransfer.getData('text/plain');
                  if (id) onReschedule(id, iso);
                }}
                className={`flex flex-col gap-1 p-1.5 ${mode === 'week' ? 'min-h-[16rem]' : 'min-h-[7rem]'} ${
                  outside ? 'bg-zinc-50' : 'bg-surface-card'
                } ${overDay === iso ? 'outline-dashed outline-2 -outline-offset-2 outline-brand-primary' : ''}`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center self-start rounded-full text-xs tabular-nums ${
                    isToday
                      ? 'bg-brand-primary font-semibold text-white'
                      : outside
                        ? 'text-zinc-400'
                        : 'text-ink-primary'
                  }`}
                  aria-label={fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' }) + (isToday ? ' (today)' : '')}
                >
                  {parseISODate(iso).getDate()}
                </span>
                {shown.map((t) => (
                  <CalendarTask key={t.id} task={t} today={today} compact={mode === 'month'} onOpen={onOpen} />
                ))}
                {hidden > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCursor(iso);
                      onShowWeek();
                    }}
                    className="self-start rounded px-1 text-[11px] font-medium text-brand-accent hover:bg-zinc-100"
                  >
                    +{hidden} more
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {undated.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-medium text-ink-muted">No due date · {undated.length}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {undated.map((t) => (
              <CalendarTask key={t.id} task={t} today={today} compact onOpen={onOpen} />
            ))}
          </div>
        </div>
      )}
      <p className="mt-3 text-[11px] text-ink-muted">Drag a task onto another day to change its due date.</p>
    </div>
  );
}

/* ---------------------------------------------------------------------------
 * Secret sauce — the rubber duck debugger. Click it, it quacks, and it asks you
 * to explain the bug one question at a time. Explaining is usually where the
 * answer turns up; the notes can be saved into a task's context.
 * ------------------------------------------------------------------------ */
const DUCK_QUESTIONS = [
  { id: 'tried', ask: "Quack! Explain to me what you've tried to debug.", label: 'Tried' },
  { id: 'expected', ask: 'What did you expect to happen?', label: 'Expected' },
  { id: 'actual', ask: 'And what actually happened instead?', label: 'Actually' },
  { id: 'next', ask: "What's one small thing you could check next?", label: 'Next check' },
];

let duckAudio = null;
/** A two-note quack, synthesized so the app ships no sound files. */
function playQuack() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    duckAudio ??= new Ctx();
    const ctx = duckAudio;
    if (ctx.state === 'suspended') ctx.resume();
    [0, 0.17].forEach((offset, i) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(i ? 520 : 640, t);
      osc.frequency.exponentialRampToValueAtTime(i ? 300 : 360, t + 0.14);
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 3;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  } catch {
    // No sound is fine; the duck still waddles.
  }
}

function DuckIcon({ className }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <ellipse cx="30" cy="44" rx="22" ry="13" fill="#FFCC33" />
      <path d="M44 38 Q58 30 54 44 Q50 50 42 48 Z" fill="#FFCC33" />
      <circle cx="24" cy="24" r="13" fill="#FFCC33" />
      <path d="M8 25 Q2 27 6 30 Q11 31 14 28 Z" fill="#F28C28" />
      <circle cx="20" cy="21" r="2.4" fill="#1F2430" />
      <circle cx="19.2" cy="20.2" r="0.8" fill="#fff" />
      <path d="M26 42 Q34 50 44 42" stroke="#E6A800" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/* ---------------------------------------------------------------------------
 * Duck progress — the duck's other job: a daily or weekly overview, worked out
 * from the board, so every fact is exact and it works without the local AI.
 * ------------------------------------------------------------------------ */

const dayOfTimestamp = (ts) => (ts ? toISODate(new Date(ts)) : null);

/** One teammate's progress for 'day' (today) or 'week' (Mon–Sun containing today). */
function progressSummary(allTasks, period, today, person) {
  const start = period === 'day' ? today : startOfWeek(today);
  const end = period === 'day' ? today : addDays(start, 6);
  const within = (iso) => Boolean(iso) && iso >= start && iso <= end;
  const stage = (id) => STAGES.find((s) => s.id === id)?.label ?? id;

  // Finished work counts for whoever finished it; everything else for its assignee.
  const done = allTasks
    .filter((t) => t.status === 'done' && completionOf(t).by === person && within(dayOfTimestamp(completionOf(t).at)))
    .sort((a, b) => (completionOf(b).at > completionOf(a).at ? 1 : -1));
  const mine = allTasks.filter((t) => t.assignee === person);
  const open = mine.filter((t) => t.status !== 'done');
  const moved = open.filter((t) => within(dayOfTimestamp(t.updatedAt)));
  const created = mine.filter((t) => within(t.createdDate) && t.status !== 'done');
  const overdue = open.filter((t) => t.dueDate && t.dueDate < today);
  const soonEnd = period === 'day' ? addDays(today, 1) : end;
  const dueSoon = open
    .filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= soonEnd)
    .sort((a, b) => (a.dueDate > b.dueDate ? 1 : -1));
  const points = done.reduce((sum, t) => sum + taskPoints(t).total, 0);
  const bugs = done.filter((t) => t.type === 'bug').length;

  const fmt = (iso, opts) => parseISODate(iso).toLocaleDateString('en-GB', opts);
  const rangeLabel =
    period === 'day'
      ? fmt(today, { weekday: 'long', day: 'numeric', month: 'short' })
      : `${fmt(start, { day: 'numeric', month: 'short' })} – ${fmt(end, { day: 'numeric', month: 'short' })}`;
  const when = period === 'day' ? 'today' : 'this week';
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  let headline;
  if (done.length) {
    headline = `Quack! You finished ${plural(done.length, 'task')} ${when}${bugs ? `, including ${plural(bugs, 'bug')}` : ''}.`;
  } else if (moved.length) {
    headline = `Nothing finished ${when} yet, but you moved ${plural(moved.length, 'task')} forward.`;
  } else if (open.length) {
    headline = `Quiet ${period === 'day' ? 'day' : 'week'} so far. Pick one small task and I'll cheer.`;
  } else {
    headline = `Nothing on your plate. Grab a task from To Do?`;
  }
  if (overdue.length) headline += ` ${plural(overdue.length, 'task')} of yours ${overdue.length === 1 ? 'is' : 'are'} overdue.`;

  const sections = [
    {
      id: 'done',
      title: 'You finished',
      items: done.map((t) => ({ task: t, meta: t.type === 'bug' ? 'bug' : 'feature' })),
      empty: `Nothing finished ${when} yet.`,
    },
    { id: 'moved', title: 'You moved forward', items: moved.map((t) => ({ task: t, meta: stage(t.status) })) },
    { id: 'new', title: 'New for you', items: created.map((t) => ({ task: t, meta: stage(t.status) })) },
    { id: 'overdue', title: 'Overdue', tone: 'overdue', items: overdue.map((t) => ({ task: t, meta: `due ${shortDate(t.dueDate)}` })) },
    {
      id: 'soon',
      title: period === 'day' ? 'Due today or tomorrow' : 'Still due this week',
      items: dueSoon.map((t) => ({ task: t, meta: t.dueDate === today ? 'today' : shortDate(t.dueDate) })),
    },
  ];

  // A paste-ready standup in the first person, written from the board so every fact is exact.
  const q = (t) => `"${t.title}"`;
  const working = open.filter((t) => t.status !== 'todo');
  const watch = [
    ...overdue.map((t) => `${q(t)} is overdue (due ${shortDate(t.dueDate)}).`),
    ...dueSoon.map((t) => `${q(t)} is due ${t.dueDate === today ? 'today' : shortDate(t.dueDate)}.`),
  ];
  const standup = [
    `${person}'s standup: ${when}, ${rangeLabel}`,
    '',
    `Done: ${done.length ? done.map(q).join('; ') + '.' : `nothing finished ${when} yet.`}`,
    `Working on: ${
      working.length ? working.map((t) => `${q(t)} (${stage(t.status)})`).join('; ') + '.' : 'nothing in progress.'
    }`,
    `Next up: ${
      open.filter((t) => t.status === 'todo').map(q).join('; ') || 'nothing in To Do.'
    }`,
    `Blockers / watch out: ${watch.length ? watch.join(' ') : 'none.'}`,
  ].join('\n');

  return { rangeLabel, headline, sections, points, openCount: open.length, standup };
}

/** "Who are you?" — a teammate picker used wherever the app shows one person's view. */
function WhoAreYou({ prompt, onPick, bubble }) {
  return (
    <div>
      <p className={bubble ? `mb-3 ${bubble}` : 'mb-3 text-sm text-ink-primary'}>{prompt}</p>
      <div className="grid gap-1.5 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
        {TEAM.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            className="flex items-center gap-2 rounded-md border border-zinc-200 bg-surface-card px-3 py-2 text-left text-sm font-medium text-ink-primary hover:border-brand-primary/40 hover:bg-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
          >
            <Avatar name={name} size="sm" />
            {name}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-ink-muted">Remembered in this browser. You can change it any time.</p>
    </div>
  );
}

function DuckProgress({ period, onPeriod, tasks, today, bubble, onOpen, onCopy, me, onMe }) {
  const person = me;
  const setMe = onMe;
  const [showStandup, setShowStandup] = useState(false);

  if (!person) {
    return <WhoAreYou prompt="Quack! Who are you? I'll show just your progress." onPick={setMe} bubble={bubble} />;
  }

  const summary = progressSummary(tasks, period, today, person);

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 rounded-md bg-zinc-50 px-2 py-1.5 ring-1 ring-zinc-200">
        <Avatar name={person} size="xs" />
        <span className="flex-1 text-xs font-medium text-ink-primary">{person}</span>
        <button
          type="button"
          onClick={() => setMe(null)}
          className="shrink-0 rounded px-1 text-[11px] font-medium text-brand-accent hover:bg-zinc-100"
        >
          Not you?
        </button>
      </div>

      <div role="radiogroup" aria-label="Summary period" className="mb-3 grid grid-cols-2 gap-0.5 rounded-lg bg-zinc-200/60 p-0.5">
        {[
          { id: 'day', label: 'Today' },
          { id: 'week', label: 'This week' },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={period === p.id}
            onClick={() => onPeriod(p.id)}
            className={`rounded-md py-1 text-xs transition-colors ${
              period === p.id ? 'bg-surface-card font-medium text-ink-primary shadow-sm' : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <p className={`mb-1 ${bubble}`}>{summary.headline}</p>
      <p className="mb-3 text-[11px] text-ink-muted">
        {summary.rangeLabel}. {summary.openCount} open, {summary.points} points earned.
      </p>

      <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
        {summary.sections
          .filter((s) => s.items.length || s.empty)
          .map((s) => (
            <section key={s.id} aria-label={s.title}>
              <h3 className={`mb-1 text-[11px] font-semibold ${s.tone === 'overdue' ? 'text-chip-overdue' : 'text-ink-muted'}`}>
                {s.title}
                {s.items.length > 0 && <span className="ml-1 font-normal">{s.items.length}</span>}
              </h3>
              {s.items.length === 0 ? (
                <p className="text-xs text-ink-muted">{s.empty}</p>
              ) : (
                <ul className="space-y-1">
                  {s.items.map(({ task, meta }) => (
                    <li key={task.id}>
                      <button
                        type="button"
                        onClick={() => onOpen(task)}
                        className={`flex w-full items-center gap-2 rounded-md border border-l-4 border-zinc-200 ${typeStyle(task.type).stripe} bg-surface-card px-2 py-1 text-left hover:bg-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40`}
                      >
                        <Avatar name={task.assignee} size="xs" />
                        <span className="min-w-0 flex-1 truncate text-xs text-ink-primary">{task.title}</span>
                        <span className="shrink-0 text-[11px] text-ink-muted">{meta}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
      </div>

      {showStandup && (
        <pre className="mt-3 max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md bg-zinc-50 p-2 font-sans text-xs leading-relaxed text-ink-primary ring-1 ring-zinc-200">
          {summary.standup}
        </pre>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setShowStandup((v) => !v)}
          aria-expanded={showStandup}
          className="rounded-md px-2 py-1.5 text-xs text-ink-muted hover:bg-zinc-100 hover:text-ink-primary"
        >
          {showStandup ? 'Hide standup' : 'Preview standup'}
        </button>
        <button
          type="button"
          onClick={() => onCopy(summary.standup)}
          className="rounded-md bg-brand-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
        >
          Copy my standup
        </button>
      </div>
    </div>
  );
}

function RubberDuck({ tasks, today, me, onMe, onOpenTask, onSaveNotes, onCopy }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState(null); // null = menu; 'day' | 'week' = progress; 'debug'
  const [cardId, setCardId] = useState(null); // null = not picked yet; 'none' = not on the board
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [quacking, setQuacking] = useState(false);
  const inputRef = useRef(null);

  // Local AI duck (Ollama behind the dev server). 'missing' = no endpoint, e.g. a static deploy.
  const [ai, setAi] = useState({ state: 'unknown' });
  const [chat, setChat] = useState([]); // [{ role: 'user' | 'assistant', content }]
  const [followUp, setFollowUp] = useState('');
  const [thinking, setThinking] = useState(false);
  const chatEndRef = useRef(null);
  const aiAbort = useRef(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/duck/status')
      .then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        if (!d) setAi({ state: 'missing' });
        else setAi(d.ok ? { state: 'ready', model: d.model } : { state: 'offline', reason: d.reason });
      })
      .catch(() => !cancelled && setAi({ state: 'missing' }));
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ block: 'end' });
  }, [chat]);

  useEffect(() => () => aiAbort.current?.abort(), []);

  const askAI = async (history) => {
    aiAbort.current?.abort();
    const controller = new AbortController();
    aiAbort.current = controller;
    setChat([...history, { role: 'assistant', content: '' }]);
    setThinking(true);
    try {
      const res = await fetch('/api/duck', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          card: card && {
            title: card.title,
            type: card.type,
            status: card.status,
            description: card.description,
            context: card.context,
          },
          answers,
          messages: history,
        }),
      });
      if (!res.ok || !res.body) throw new Error(await res.text());
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setChat([...history, { role: 'assistant', content: text }]);
      }
      if (!text.trim()) throw new Error('The AI duck had nothing to say. Try again.');
    } catch (e) {
      if (controller.signal.aborted) return;
      setChat([...history, { role: 'assistant', content: '', error: e.message || 'The AI duck is offline.' }]);
    } finally {
      if (aiAbort.current === controller) setThinking(false);
    }
  };

  const sendFollowUp = () => {
    const text = followUp.trim();
    if (!text || thinking) return;
    setFollowUp('');
    askAI([...chat.filter((m) => !m.error), { role: 'user', content: text }]);
  };

  const quack = () => {
    playQuack();
    setQuacking(false);
    requestAnimationFrame(() => setQuacking(true));
  };

  // Which card? Open bug cards first; if there are none, any open task.
  const openBugs = tasks.filter((t) => t.status !== 'done' && t.type === 'bug');
  const choices = openBugs.length ? openBugs : tasks.filter((t) => t.status !== 'done');
  const card = cardId && cardId !== 'none' ? tasks.find((t) => t.id === cardId) ?? null : null;
  const picking = cardId === null || (cardId !== 'none' && !card);

  const finished = !picking && step >= DUCK_QUESTIONS.length;
  const current = DUCK_QUESTIONS[step];
  const draft = current ? answers[current.id] ?? '' : '';

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (open && !picking && !finished) inputRef.current?.focus();
  }, [open, picking, step, finished]);

  const pick = (id) => {
    setCardId(id);
    setStep(0);
    quack();
  };

  const next = () => {
    if (!draft.trim()) return;
    setStep((s) => s + 1);
    quack();
  };

  const reset = () => {
    aiAbort.current?.abort();
    setMode(null);
    setAnswers({});
    setStep(0);
    setCardId(null);
    setChat([]);
    setFollowUp('');
    setThinking(false);
  };

  const flat = (text) => text.trim().replace(/\s*\n\s*/g, ' ');
  const lastReply = [...chat].reverse().find((m) => m.role === 'assistant' && m.content.trim() && !m.error);
  const notes = [
    ...DUCK_QUESTIONS.filter((q) => answers[q.id]?.trim()).map((q) => `- ${q.label}: ${flat(answers[q.id])}`),
    ...(lastReply && !thinking ? [`- AI duck (${ai.model ?? 'local model'}): ${flat(lastReply.content)}`] : []),
  ];

  const bubble = 'rounded-lg rounded-bl-none bg-[#FFF4CC] px-3 py-2 text-sm text-[#5C4400]';
  const subtitle =
    mode === null
      ? 'What do you need?'
      : mode !== 'debug'
        ? 'Progress summary'
        : picking
          ? 'Debugging: pick a card first'
          : finished
            ? 'Debugging: all four answered'
            : `Debugging: question ${step + 1} of ${DUCK_QUESTIONS.length}`;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <section
          role="dialog"
          aria-label="Rubber duck"
          className="w-[min(24rem,calc(100vw-2.5rem))] rounded-xl border border-zinc-200 bg-surface-card p-4 shadow-lg"
        >
          <header className="mb-3 flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink-primary">Rubber duck</h2>
              <p className="text-[11px] text-ink-muted">{subtitle}</p>
            </div>
            <span className="flex items-center gap-1">
            {mode !== null && (
              <button
                type="button"
                onClick={() => setMode(null)}
                className="rounded-md px-1.5 py-1 text-[11px] font-medium text-ink-muted hover:bg-zinc-100 hover:text-ink-primary"
              >
                Menu
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close the rubber duck"
              className="rounded-md p-1 text-ink-muted hover:bg-zinc-100 hover:text-ink-primary"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
            </span>
          </header>

          {mode === null ? (
            <div>
              <p className={`mb-3 ${bubble}`}>Quack! Want to see your progress, or talk through a bug?</p>
              <div className="grid gap-1.5">
                {[
                  { id: 'day', label: "Today's progress", hint: 'What you finished, moved and have due today' },
                  { id: 'week', label: "This week's progress", hint: 'Your week so far, Monday to Sunday' },
                  { id: 'debug', label: 'Debug a bug', hint: 'Explain it to the duck, one question at a time' },
                ].map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setMode(o.id);
                      quack();
                    }}
                    className="rounded-md border border-zinc-200 bg-surface-card px-3 py-2 text-left hover:border-brand-primary/40 hover:bg-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40"
                  >
                    <span className="block text-sm font-medium text-ink-primary">{o.label}</span>
                    <span className="block text-[11px] text-ink-muted">{o.hint}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : mode !== 'debug' ? (
            <DuckProgress
              period={mode}
              onPeriod={setMode}
              tasks={tasks}
              today={today}
              bubble={bubble}
              onOpen={onOpenTask}
              onCopy={onCopy}
              me={me}
              onMe={onMe}
            />
          ) : (
          <>
          {!picking && (
            <div className="mb-3 flex items-center gap-2 rounded-md bg-zinc-50 px-2 py-1.5 ring-1 ring-zinc-200">
              {card ? (
                <>
                  <span className={`h-4 w-1 shrink-0 rounded-full ${card.type === 'bug' ? 'bg-bug' : 'bg-feature'}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink-primary">{card.title}</span>
                </>
              ) : (
                <span className="flex-1 text-xs text-ink-muted">Not on the board yet</span>
              )}
              <button
                type="button"
                onClick={() => setCardId(null)}
                className="shrink-0 rounded px-1 text-[11px] font-medium text-brand-accent hover:bg-zinc-100"
              >
                Change
              </button>
            </div>
          )}

          {picking ? (
            <div>
              <p className={`mb-3 ${bubble}`}>
                {openBugs.length
                  ? 'Quack! Which bug card are we talking about?'
                  : 'Quack! No open bug cards. Which card are we talking about?'}
              </p>
              <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                {choices.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => pick(t.id)}
                      className={`flex w-full items-center gap-2 rounded-md border border-l-4 border-zinc-200 ${typeStyle(t.type).stripe} bg-surface-card px-2 py-1.5 text-left hover:bg-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/40`}
                    >
                      <Avatar name={t.assignee} size="xs" />
                      <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink-primary">{t.title}</span>
                      <span className="shrink-0 text-[11px] text-ink-muted">
                        {STAGES.find((s) => s.id === t.status)?.label}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => pick('none')}
                className="mt-2 rounded px-1 py-1 text-xs text-ink-muted hover:bg-zinc-100 hover:text-ink-primary"
              >
                It's not on the board yet
              </button>
            </div>
          ) : !finished ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                next();
              }}
            >
              <p className={`mb-2 ${bubble}`}>{current.ask}</p>
              <textarea
                ref={inputRef}
                rows={4}
                value={draft}
                onChange={(e) => setAnswers((a) => ({ ...a, [current.id]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    next();
                  }
                }}
                placeholder="Talk it through, like the duck has never seen your code."
                className={inputClass}
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => (step === 0 ? setCardId(null) : setStep((s) => s - 1))}
                  className="rounded-md px-2 py-1.5 text-xs text-ink-muted hover:bg-zinc-100"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="rounded-md bg-brand-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {step === DUCK_QUESTIONS.length - 1 ? 'Finish' : 'Next'}
                </button>
              </div>
            </form>
          ) : (
            <div>
              <p className={`mb-3 ${bubble}`}>
                Quack. Did the bug show itself while you explained it? Either way, here are your notes.
              </p>
              {chat.length === 0 ? (
                <>
                  <pre className="mb-3 max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md bg-zinc-50 p-2 font-mono text-[11px] leading-relaxed text-ink-primary ring-1 ring-zinc-200">
                {notes.join('\n')}
              </pre>
                  {ai.state === 'ready' && (
                    <button
                      type="button"
                      onClick={() => {
                        quack();
                        askAI([]);
                      }}
                      className="mb-3 flex w-full items-center justify-center gap-2 rounded-md border border-brand-primary/40 bg-brand-primary/5 px-3 py-2 text-xs font-medium text-brand-primary hover:bg-brand-primary/10"
                    >
                      Ask the AI duck
                      <span className="font-normal text-ink-muted">· {ai.model}, on this computer</span>
                    </button>
                  )}
                  {ai.state === 'offline' && (
                    <p className="mb-3 text-[11px] leading-snug text-ink-muted">
                      The AI duck is offline. {ai.reason}
                    </p>
                  )}
                </>
              ) : (
                <div className="mb-3">
                  <div className="max-h-64 space-y-2 overflow-y-auto pr-1" aria-live="polite">
                    {chat.map((m, i) =>
                      m.role === 'user' ? (
                        <p
                          key={i}
                          className="ml-8 whitespace-pre-wrap rounded-lg rounded-br-none bg-zinc-100 px-3 py-2 text-sm text-ink-primary"
                        >
                          {m.content}
                        </p>
                      ) : m.error ? (
                        <p key={i} className="rounded-lg bg-tint-overdue px-3 py-2 text-xs text-chip-overdue">
                          {m.error}
                        </p>
                      ) : (
                        <p key={i} className={`mr-4 whitespace-pre-wrap ${bubble}`}>
                          {m.content || <span className="text-[#5C4400]/60">Thinking…</span>}
                        </p>
                      ),
                    )}
                    <div ref={chatEndRef} />
                  </div>
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendFollowUp();
                    }}
                  >
                    <input
                      value={followUp}
                      onChange={(e) => setFollowUp(e.target.value)}
                      placeholder={thinking ? 'The duck is thinking…' : 'Answer the duck'}
                      aria-label="Reply to the AI duck"
                      className={inputClass.replace('mt-1 ', '')}
                    />
                    <button
                      type="submit"
                      disabled={!followUp.trim() || thinking}
                      className="shrink-0 rounded-md bg-brand-primary px-3 text-xs font-medium text-white hover:opacity-90 disabled:opacity-40"
                    >
                      Send
                    </button>
                  </form>
                  <p className="mt-1.5 text-[11px] text-ink-muted">
                    {ai.model ?? 'Local model'} via Ollama on this computer. It can be wrong, so check before you change code.
                  </p>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    reset();
                    setMode('debug');
                    quack();
                  }}
                  className="rounded-md px-2 py-1.5 text-xs text-ink-muted hover:bg-zinc-100"
                >
                  Start over
                </button>
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onCopy(`## Rubber duck notes${card ? ` — ${card.title}` : ''}\n${notes.join('\n')}`)}
                    className="rounded-md px-2 py-1.5 text-xs font-medium text-brand-accent hover:bg-zinc-100"
                  >
                    Copy notes
                  </button>
                  {card && (
                    <button
                      type="button"
                      onClick={() => {
                        onSaveNotes(card.id, notes);
                        setOpen(false);
                        reset();
                      }}
                      className="rounded-md bg-brand-primary px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                    >
                      Save to card
                    </button>
                  )}
                </span>
              </div>
            </div>
          )}
          </>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          quack();
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-label={open ? 'Close the rubber duck' : 'Open the rubber duck: progress summary or debugging help'}
        title="Rubber duck"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-card shadow-lg ring-1 ring-zinc-200 transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary/50"
      >
        <span className={quacking ? 'duck-quack' : ''} onAnimationEnd={() => setQuacking(false)}>
          <DuckIcon className="h-10 w-10" />
        </span>
      </button>
    </div>
  );
}

const ME_KEY = 'grabit.me';

export default function App() {
  const [tasks, setTasks] = useLocalStorage('vibetracker.tasks', SEED_TASKS);

  // Boards saved before the starter cards had briefings: fill in an empty context on a
  // starter card (same id and title) from the seed. Anything someone wrote is kept.
  useEffect(() => {
    const seedById = Object.fromEntries(SEED_TASKS.map((t) => [t.id, t]));
    const needsFill = (t) => {
      const seed = seedById[t.id];
      return seed?.context && seed.title === t.title && !t.context?.trim();
    };
    if (!tasks.some(needsFill)) return;
    setTasks((prev) =>
      prev.map((t) =>
        needsFill(t)
          ? {
              ...t,
              context: seedById[t.id].context,
              contextTool: t.contextTool ?? seedById[t.id].contextTool ?? null,
              contextUpdatedAt: t.contextUpdatedAt ?? seedById[t.id].contextUpdatedAt ?? null,
            }
          : t,
      ),
    );
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const today = useToday();

  // null = modal closed; {} = creating; a Task = editing that task.
  const [editing, setEditing] = useState(null);
  const closeModal = useCallback(() => setEditing(null), []);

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

  // Moving a task to another stage (drag-and-drop or the modal's status dropdown)
  // stamps `updatedAt`; reaching Done also stamps `completedAt` / `completedBy`
  // for the leaderboard, and leaving Done clears them.
  const withStatus = (t, status) => {
    if (t.status === status) return t;
    const now = new Date().toISOString();
    const done = status === 'done';
    return { ...t, status, updatedAt: now, completedAt: done ? now : null, completedBy: done ? t.assignee : null };
  };

  // Feedback after a stage change: celebrate Done, warn about WIP limits.
  const afterMove = (after) => {
    if (after.status === 'done') {
      const { total } = taskPoints(after);
      showToast(`+${total} pts for ${after.completedBy}. ${after.type === 'bug' ? 'Bug squashed!' : 'Shipped!'}`);
      burstConfetti();
      return;
    }
    const limit = WIP_LIMITS[after.status];
    if (!limit) return;
    const count = tasks.filter((t) => t.status === after.status && t.id !== after.id).length + 1;
    if (count > limit) {
      const label = STAGES.find((st) => st.id === after.status)?.label;
      showToast(`${label} is over its WIP limit (${count}/${limit}). Finish something before starting more.`);
    }
  };

  const moveTask = (id, status) => {
    const before = tasks.find((t) => t.id === id);
    if (!before || before.status === status) return;
    const after = withStatus(before, status);
    setTasks((prev) => prev.map((t) => (t.id === id ? after : t)));
    afterMove(after);
  };

  // M10 — copy a task (or the modal's unsaved form) as a Markdown briefing.
  const copyContext = async (task) => {
    const ok = await copyText(taskToMarkdown(task, today));
    showToast(ok ? 'Copied. Paste it into your AI teammate.' : "Couldn't copy — check clipboard permissions.");
    return ok;
  };

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  // Calendar views — dropping a task on another day moves its due date.
  const reschedule = (id, iso) => {
    const before = tasks.find((t) => t.id === id);
    if (!before || before.dueDate === iso) return;
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, dueDate: iso, updatedAt: new Date().toISOString() } : t)),
    );
    showToast(`“${before.title}” is now due ${shortDate(iso)}.`);
  };

  // Rubber duck — append the session's notes to a task's context.
  const saveDuckNotes = (id, lines) => {
    const task = tasks.find((t) => t.id === id);
    if (!task || !lines.length) return;
    const stamp = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const block = `## Rubber duck (${stamp})\n${lines.join('\n')}`;
    const context = task.context?.trim() ? `${task.context.trimEnd()}\n\n${block}` : block;
    const now = new Date().toISOString();
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, context, contextUpdatedAt: now } : t)));
    showToast(`Quack! Notes saved to “${task.title}”.`);
  };
  const copyDuckNotes = async (text) => {
    const ok = await copyText(text);
    showToast(ok ? 'Copied to clipboard.' : "Couldn't copy — check clipboard permissions.");
  };

  const handOff = (id, name) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, assignee: name } : t)));
    acknowledgeHandOff(id, name);
  };

  const saveTask = (task) => {
    if (task.id) {
      const before = tasks.find((t) => t.id === task.id);
      if (!before) return;
      const moved = before.status !== task.status;
      const merged = { ...before, ...task, status: before.status };
      const after = moved ? withStatus(merged, task.status) : merged;
      setTasks((prev) => prev.map((t) => (t.id === task.id ? after : t)));
      if (before.assignee !== task.assignee) acknowledgeHandOff(task.id, task.assignee);
      else if (moved) afterMove(after);
    } else {
      const created = { ...task, id: newId(), createdDate: todayISO() };
      const finished = task.status === 'done' ? withStatus({ ...created, status: 'todo' }, 'done') : created;
      setTasks((prev) => [...prev, finished]);
      if (finished.status !== 'todo') afterMove(finished);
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

  // --- Shell: sidebar navigation, teammate filter, search -------------------
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [assignee, setAssignee] = useState(null);
  const [query, setQuery] = useState('');
  const [view, setView] = useState('tracker'); // 'tracker' | 'leaderboard'
  const [boardView, setBoardView] = useState('board'); // 'board' | 'week' | 'month'

  // Who is using this browser — picked once, used by the duck's progress view and the badges.
  // Saved per browser, but not synced live between tabs, so two tabs can be two people.
  const [me, setMeState] = useState(() => {
    try {
      const v = JSON.parse(window.localStorage.getItem(ME_KEY));
      return TEAM.includes(v) ? v : null;
    } catch {
      return null;
    }
  });
  const setMe = (name) => {
    setMeState(name);
    try {
      if (name) window.localStorage.setItem(ME_KEY, JSON.stringify(name));
      else window.localStorage.removeItem(ME_KEY);
    } catch {
      /* private mode — keep it for this visit only */
    }
  };
  const searchRef = useRef(null);
  const now = useNow();

  // M12 — themes (saved), viewer identity (per window) and live presence.
  const [theme, setTheme] = useLocalStorage('vibetracker.theme', 'calm');
  useEffect(() => {
    document.documentElement.dataset.theme = THEMES.some((t) => t.id === theme) ? theme : 'calm';
  }, [theme]);
  const [viewer] = useSessionState(
    'grabit.live.viewer',
    () => `Guest ${GUEST_NAMES[Math.floor(Math.random() * GUEST_NAMES.length)]}`,
  );
  const presence = usePresence(viewer);

  // "/" jumps to search (unless you're already typing somewhere).
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navigate = (id) => {
    setSidebarOpen(false);
    if (id === 'leaderboard') {
      setView('leaderboard');
      window.scrollTo({ top: 0 });
      return;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scroll = () =>
      document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (view !== 'tracker') {
      setView('tracker');
      setTimeout(scroll, 0); // wait for the tracker sections to render
    } else {
      scroll();
    }
  };

  const q = query.trim().toLowerCase();
  const visibleTasks = tasks.filter(
    (t) =>
      (!assignee || t.assignee === assignee) &&
      (!q || [t.title, t.description, t.context].some((v) => v?.toLowerCase().includes(q))),
  );
  const filtering = Boolean(assignee || q);
  const sectionLabel = view === 'leaderboard' ? 'Leaderboard' : 'Board';

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        active={view === 'leaderboard' ? 'leaderboard' : 'board'}
        onNavigate={navigate}
        tasks={tasks}
        anchors={anchors}
        assignee={assignee}
        onFilter={(name) => {
          setAssignee(name);
          setSidebarOpen(false);
          if (view !== 'tracker') navigate('board');
        }}
        theme={theme}
        onTheme={setTheme}
      />

      <div className="lg:pl-56">
        <TopBar
          title={sectionLabel}
          onMenu={() => setSidebarOpen(true)}
          query={query}
          onQuery={setQuery}
          searchRef={searchRef}
          onNewTask={() => setEditing({})}
          showSearch={view === 'tracker'}
          presence={presence.peers.length ? <PresenceStack self={presence.self} peers={presence.peers} viewer={viewer} /> : null}
        />

        <main className="mx-auto max-w-[1400px] space-y-10 px-4 pb-16 pt-6 sm:px-6">
          {view === 'leaderboard' ? (
            <Leaderboard tasks={tasks} now={now} onOpen={setEditing} me={me} onMe={setMe} />
          ) : (
          <>
          <DrivingStrip tasks={tasks} onOpen={setEditing} />

          <AnchorBoard anchors={anchors} onSave={saveAnchor} />

          <section id="board" aria-labelledby="board-title" className="scroll-mt-20">
            <SectionHeader
              id="board-title"
              title="Board"
              meta={
                filtering
                  ? `${visibleTasks.length} of ${tasks.length} tasks`
                  : `${tasks.length} tasks`
              }
            >
              <div className="flex flex-wrap items-center gap-3">
              {filtering && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {assignee && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-card py-0.5 pl-0.5 pr-2 ring-1 ring-zinc-200">
                      <Avatar name={assignee} size="xs" />
                      {assignee}'s tasks
                    </span>
                  )}
                  {q && (
                    <span className="rounded-full bg-surface-card px-2 py-0.5 ring-1 ring-zinc-200">
                      Matching “{query.trim()}”
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAssignee(null);
                      setQuery('');
                    }}
                    className="rounded-md px-1.5 py-0.5 text-brand-accent hover:bg-zinc-200/60"
                  >
                    Clear filters
                  </button>
                </div>
              )}
              <ViewSwitcher view={boardView} onView={setBoardView} />
              </div>
            </SectionHeader>
            {boardView !== 'board' ? (
              <CalendarView
                mode={boardView}
                tasks={visibleTasks}
                today={today}
                onOpen={setEditing}
                onReschedule={reschedule}
                onShowWeek={() => setBoardView('week')}
              />
            ) : (
            <div className="-mx-1 grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-4 overflow-x-auto px-1 pb-2">
              {STAGES.map((stage) => (
                <Column
                  key={stage.id}
                  stage={stage}
                  tasks={visibleTasks.filter((t) => t.status === stage.id)}
                  wipCount={tasks.filter((t) => t.status === stage.id).length}
                  onOpen={setEditing}
                  today={today}
                  onDropTask={moveTask}
                  onHandOff={handOff}
                  highlightedId={highlightedId}
                />
              ))}
            </div>
            )}
          </section>

          </>
          )}
        </main>
      </div>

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

      <RubberDuck tasks={tasks} today={today} me={me} onMe={setMe} onOpenTask={setEditing} onSaveNotes={saveDuckNotes} onCopy={copyDuckNotes} />
      <Toast toast={toast} />
      <LiveLayer peers={presence.peers} ripples={presence.ripples} />
    </div>
  );
}
