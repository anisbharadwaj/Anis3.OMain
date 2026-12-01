// ANIS 3.0 — Toolbox: 12 owner utilities, all local-first and honest.
// 1 daily motivation, 2 water tracker, 3 20-20-20 eye breaks, 4 password
// generator + strength, 5 JSON formatter, 6 text case converter,
// 7 unit converter, 8 safe calculator + history, 9 important dates,
// 10 expense tracker with budget, 11 timed reminders (consent-gated
// notifications), 12 decision helper. Nothing here calls a paid API.

// ---------------------------------------------------------------------------
// State + persistence
// ---------------------------------------------------------------------------

interface ToolState {
  waterGoalMl: number;
  water: Record<string, number>; // date -> ml
  lastEyeBreak: string | null;
  calculatorHistory: { expr: string; result: string; at: string }[];
  importantDates: { id: string; name: string; date: string; repeatYearly: boolean }[];
  expenses: { id: string; amount: number; category: string; note: string; date: string }[];
  monthlyBudget: number;
  reminders: { id: string; text: string; when: string; done: boolean; notified: boolean }[];
}

function initialToolState(): ToolState {
  return {
    waterGoalMl: 2500,
    water: {},
    lastEyeBreak: null,
    calculatorHistory: [],
    importantDates: [],
    expenses: [],
    monthlyBudget: 0,
    reminders: [],
  };
}

let toolState: ToolState = initialToolState();
const TOOL_KEY = "anis3_toolbox";
let toolStorage = false;

export function initToolboxStorage(): void {
  try {
    const raw = localStorage.getItem(TOOL_KEY);
    if (raw) toolState = { ...initialToolState(), ...(JSON.parse(raw) as ToolState) };
    toolStorage = true;
  } catch {
    toolStorage = false;
  }
}

function persistTools(): void {
  if (!toolStorage) return;
  try {
    localStorage.setItem(TOOL_KEY, JSON.stringify(toolState));
  } catch {
    toolStorage = false;
  }
}

function tuid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export function isoDate(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// ---------------------------------------------------------------------------
// 1. Daily motivation — curated, deterministic by date, never fetched
// ---------------------------------------------------------------------------

const QUOTES = [
  "Small consistent effort beats rare bursts of genius.",
  "The expert in anything was once a beginner who refused to quit.",
  "Discipline is choosing what you want most over what you want now.",
  "You do not rise to your goals; you fall to your systems.",
  "One focused hour today outranks five distracted ones.",
  "Progress is quiet. Trust the work you did when nobody watched.",
  "Hard things are only hard before you do them the first time.",
  "Your future self is watching today's choices.",
  "Study like you mean it, rest like you earned it.",
  "Every page you read is a brick in the person you are building.",
  "The plan does not need to be perfect. It needs to start.",
  "Momentum is built one finished task at a time.",
];

export function dailyQuote(date: string = isoDate()): { quote: string; date: string } {
  let hash = 0;
  for (const ch of date) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const quote = QUOTES[hash % QUOTES.length] ?? QUOTES[0]!;
  return { quote, date };
}

// ---------------------------------------------------------------------------
// 2. Water tracker
// ---------------------------------------------------------------------------

export function setWaterGoal(ml: number): void {
  if (ml < 500 || ml > 10000) throw new Error("WATER_GOAL_RANGE — 500..10000 ml");
  toolState.waterGoalMl = ml;
  persistTools();
}

export function logWater(ml: number, date: string = isoDate()): number {
  if (ml <= 0 || ml > 3000) throw new Error("WATER_AMOUNT_RANGE — 1..3000 ml per entry");
  toolState.water[date] = (toolState.water[date] ?? 0) + ml;
  persistTools();
  return toolState.water[date];
}

export function waterToday(date: string = isoDate()): {
  ml: number;
  goalMl: number;
  percent: number;
} {
  const ml = toolState.water[date] ?? 0;
  return {
    ml,
    goalMl: toolState.waterGoalMl,
    percent: Math.min(100, Math.round((ml / toolState.waterGoalMl) * 100)),
  };
}

// ---------------------------------------------------------------------------
// 3. 20-20-20 eye breaks
// ---------------------------------------------------------------------------

export function markEyeBreak(now: Date = new Date()): void {
  toolState.lastEyeBreak = now.toISOString();
  persistTools();
}

export function eyeBreakStatus(now: Date = new Date()): {
  minutesSince: number;
  due: boolean;
  message: string;
} {
  if (!toolState.lastEyeBreak)
    return {
      minutesSince: Infinity,
      due: true,
      message: "No break recorded yet — look 20 feet away for 20 seconds now.",
    };
  const minutesSince = Math.round(
    (now.getTime() - new Date(toolState.lastEyeBreak).getTime()) / 60000,
  );
  if (minutesSince >= 20)
    return {
      minutesSince,
      due: true,
      message: `${minutesSince} minutes on screens — 20-20-20 break: look 20 feet away for 20 seconds.`,
    };
  return { minutesSince, due: false, message: `Next eye break in ${20 - minutesSince} min.` };
}

// ---------------------------------------------------------------------------
// 4. Password generator + strength
// ---------------------------------------------------------------------------

const PW_SETS = {
  lower: "abcdefghijkmnopqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  digits: "23456789",
  symbols: "!@#$%^&*()-_=+[]{}",
};

export function generatePassword(
  length = 16,
  opts: { upper?: boolean; digits?: boolean; symbols?: boolean } = {},
): string {
  if (length < 8 || length > 128) throw new Error("PASSWORD_LENGTH_RANGE — 8..128");
  let pool = PW_SETS.lower;
  if (opts.upper !== false) pool += PW_SETS.upper;
  if (opts.digits !== false) pool += PW_SETS.digits;
  if (opts.symbols) pool += PW_SETS.symbols;
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += pool.charAt(b % pool.length);
  return out;
}

export function passwordStrength(pw: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  entropyBits: number;
} {
  if (!pw) return { score: 0, label: "empty", entropyBits: 0 };
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/[0-9]/.test(pw)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
  const entropyBits = Math.round(pw.length * Math.log2(Math.max(pool, 2)));
  const score: 0 | 1 | 2 | 3 | 4 =
    entropyBits < 28 ? 0 : entropyBits < 40 ? 1 : entropyBits < 60 ? 2 : entropyBits < 90 ? 3 : 4;
  const labels = ["very weak", "weak", "fair", "strong", "excellent"];
  return { score, label: labels[score] ?? "unknown", entropyBits };
}

// ---------------------------------------------------------------------------
// 5. JSON formatter / validator
// ---------------------------------------------------------------------------

export function formatJson(text: string): { ok: boolean; result?: string; error?: string } {
  try {
    return { ok: true, result: JSON.stringify(JSON.parse(text), null, 2) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Invalid JSON" };
  }
}

// ---------------------------------------------------------------------------
// 6. Text case converter
// ---------------------------------------------------------------------------

export function convertCase(
  text: string,
  style: "camel" | "snake" | "kebab" | "title" | "upper" | "lower",
): string {
  const words = text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (words.length === 0) return "";
  switch (style) {
    case "camel":
      return words
        .map((w, i) =>
          i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        )
        .join("");
    case "snake":
      return words.map((w) => w.toLowerCase()).join("_");
    case "kebab":
      return words.map((w) => w.toLowerCase()).join("-");
    case "title":
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
    case "upper":
      return words.join(" ").toUpperCase();
    case "lower":
      return words.join(" ").toLowerCase();
  }
}

// ---------------------------------------------------------------------------
// 7. Unit converter — pure math, exact factors
// ---------------------------------------------------------------------------

const LENGTH: Record<string, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
  km: 1000,
  in: 0.0254,
  ft: 0.3048,
  yd: 0.9144,
  mi: 1609.344,
};
const WEIGHT: Record<string, number> = {
  mg: 0.000001,
  g: 0.001,
  kg: 1,
  t: 1000,
  oz: 0.028349523125,
  lb: 0.45359237,
};
const SPEED: Record<string, number> = { "km/h": 1, "m/s": 3.6, mph: 1.609344, knot: 1.852 };
const DATA: Record<string, number> = {
  B: 1,
  KB: 1024,
  MB: 1024 ** 2,
  GB: 1024 ** 3,
  TB: 1024 ** 4,
};

export function convertUnits(
  value: number,
  from: string,
  to: string,
): { ok: boolean; result?: number; error?: string } {
  if (!Number.isFinite(value)) return { ok: false, error: "Value must be a finite number." };
  if (from === to) return { ok: true, result: value };
  const fl = LENGTH[from];
  const tl = LENGTH[to];
  if (fl !== undefined && tl !== undefined) return { ok: true, result: (value * fl) / tl };
  const fw = WEIGHT[from];
  const tw = WEIGHT[to];
  if (fw !== undefined && tw !== undefined) return { ok: true, result: (value * fw) / tw };
  const fs = SPEED[from];
  const ts = SPEED[to];
  if (fs !== undefined && ts !== undefined) return { ok: true, result: (value * fs) / ts };
  const fd = DATA[from];
  const td = DATA[to];
  if (fd !== undefined && td !== undefined) return { ok: true, result: (value * fd) / td };
  if ((from === "C" || from === "F" || from === "K") && (to === "C" || to === "F" || to === "K")) {
    const celsius = from === "C" ? value : from === "F" ? ((value - 32) * 5) / 9 : value - 273.15;
    return {
      ok: true,
      result: to === "C" ? celsius : to === "F" ? (celsius * 9) / 5 + 32 : celsius + 273.15,
    };
  }
  return { ok: false, error: `Incompatible units: ${from} -> ${to}` };
}

// ---------------------------------------------------------------------------
// 8. Safe calculator — tokenizer + shunting-yard, no eval
// ---------------------------------------------------------------------------

export function evaluateExpression(expr: string): { ok: boolean; result?: number; error?: string } {
  const clean = expr.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/");
  if (!clean) return { ok: false, error: "Empty expression." };
  if (!/^[0-9+\-*/%^().]+$/.test(clean))
    return { ok: false, error: "Only numbers and + - * / % ^ ( ) are allowed." };
  const tokens = clean.match(/(\d+\.?\d*|\.\d+|[+\-*/%^()])/g);
  if (!tokens) return { ok: false, error: "Could not parse expression." };

  const prec: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2, "%": 2, "^": 3 };
  const output: (number | string)[] = [];
  const ops: string[] = [];
  let prevType: "num" | "op" | "open" | null = null;

  for (const t of tokens) {
    if (/^[\d.]+$/.test(t)) {
      output.push(parseFloat(t));
      prevType = "num";
    } else if (t === "(") {
      ops.push(t);
      prevType = "open";
    } else if (t === ")") {
      while (ops.length && ops[ops.length - 1] !== "(") output.push(ops.pop() as string);
      if (!ops.length) return { ok: false, error: "Mismatched parenthesis." };
      ops.pop();
      prevType = "num";
    } else {
      const unary =
        (t === "-" || t === "+") && (prevType === null || prevType === "op" || prevType === "open");
      if (unary) {
        output.push(0);
        ops.push(t === "-" ? "-" : "+");
        prevType = "op";
        continue;
      }
      for (;;) {
        const top = ops[ops.length - 1];
        const precTop = top === undefined ? undefined : prec[top];
        const precT = prec[t];
        if (
          top === undefined ||
          top === "(" ||
          precTop === undefined ||
          precT === undefined ||
          precTop < precT
        )
          break;
        output.push(ops.pop() as string);
      }
      ops.push(t);
      prevType = "op";
    }
  }
  while (ops.length) {
    const op = ops.pop() as string;
    if (op === "(") return { ok: false, error: "Mismatched parenthesis." };
    output.push(op);
  }

  const stack: number[] = [];
  for (const t of output) {
    if (typeof t === "number") {
      stack.push(t);
      continue;
    }
    const b = stack.pop();
    const a = stack.pop();
    if (a === undefined || b === undefined) return { ok: false, error: "Malformed expression." };
    switch (t) {
      case "+":
        stack.push(a + b);
        break;
      case "-":
        stack.push(a - b);
        break;
      case "*":
        stack.push(a * b);
        break;
      case "/":
        if (b === 0) return { ok: false, error: "Division by zero." };
        stack.push(a / b);
        break;
      case "%":
        stack.push(a % b);
        break;
      case "^":
        stack.push(Math.pow(a, b));
        break;
    }
  }
  const final = stack.length === 1 ? stack[0] : undefined;
  if (final === undefined || !Number.isFinite(final))
    return { ok: false, error: "Malformed expression." };
  return { ok: true, result: final };
}

export function calculatorPush(expr: string, result: string): void {
  toolState.calculatorHistory.unshift({ expr, result, at: new Date().toISOString() });
  toolState.calculatorHistory = toolState.calculatorHistory.slice(0, 50);
  persistTools();
}

export function calculatorHistory(): { expr: string; result: string; at: string }[] {
  return [...toolState.calculatorHistory];
}

export function calculatorClear(): void {
  toolState.calculatorHistory = [];
  persistTools();
}

// ---------------------------------------------------------------------------
// 9. Important dates
// ---------------------------------------------------------------------------

export function addImportantDate(
  name: string,
  date: string,
  repeatYearly = true,
): { id: string; name: string; date: string; repeatYearly: boolean } {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("DATE_NAME_REQUIRED");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("INVALID_DATE — use yyyy-mm-dd");
  const entry = { id: tuid("dat"), name: trimmed, date, repeatYearly };
  toolState.importantDates.push(entry);
  persistTools();
  return entry;
}

export function removeImportantDate(id: string): void {
  toolState.importantDates = toolState.importantDates.filter((d) => d.id !== id);
  persistTools();
}

export function listImportantDates(): {
  id: string;
  name: string;
  date: string;
  repeatYearly: boolean;
  daysLeft: number;
}[] {
  const today = new Date(isoDate() + "T00:00:00");
  return toolState.importantDates
    .map((d) => {
      let next = new Date(d.date + "T00:00:00");
      if (d.repeatYearly) {
        while (next.getTime() < today.getTime())
          next = new Date(next.getFullYear() + 1, next.getMonth(), next.getDate());
      }
      const daysLeft = Math.round((next.getTime() - today.getTime()) / 86400000);
      return { ...d, daysLeft };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

// ---------------------------------------------------------------------------
// 10. Expense tracker + monthly budget
// ---------------------------------------------------------------------------

const EXPENSE_CATEGORIES = ["food", "travel", "study", "fun", "bills", "other"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_CATEGORY_LIST: readonly string[] = EXPENSE_CATEGORIES;

export function addExpense(
  amount: number,
  category: string,
  note = "",
  date: string = isoDate(),
): { id: string } {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("AMOUNT_MUST_BE_POSITIVE");
  if (!EXPENSE_CATEGORIES.includes(category as ExpenseCategory))
    throw new Error("UNKNOWN_CATEGORY");
  const e = { id: tuid("exp"), amount, category, note: note.trim(), date };
  toolState.expenses.push(e);
  persistTools();
  return { id: e.id };
}

export function setMonthlyBudget(amount: number): void {
  if (amount < 0) throw new Error("BUDGET_MUST_BE_NON_NEGATIVE");
  toolState.monthlyBudget = amount;
  persistTools();
}

export function expenseSummary(month: string = isoDate().slice(0, 7)): {
  byCategory: Record<string, number>;
  total: number;
  budget: number;
  remaining: number | null;
  overBudget: boolean;
} {
  const byCategory: Record<string, number> = {};
  let total = 0;
  for (const e of toolState.expenses) {
    if (!e.date.startsWith(month)) continue;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.amount;
    total += e.amount;
  }
  const budget = toolState.monthlyBudget;
  return {
    byCategory,
    total,
    budget,
    remaining: budget > 0 ? budget - total : null,
    overBudget: budget > 0 && total > budget,
  };
}

// ---------------------------------------------------------------------------
// 11. Timed reminders (browser notifications are consent-gated in the UI)
// ---------------------------------------------------------------------------

export function addReminder(
  text: string,
  when: string,
): { id: string; text: string; when: string } {
  const trimmed = text.trim();
  if (!trimmed) throw new Error("REMINDER_TEXT_REQUIRED");
  const whenDate = new Date(when);
  if (Number.isNaN(whenDate.getTime())) throw new Error("INVALID_TIME");
  const r = {
    id: tuid("rem"),
    text: trimmed,
    when: whenDate.toISOString(),
    done: false,
    notified: false,
  };
  toolState.reminders.push(r);
  persistTools();
  return { id: r.id, text: r.text, when: r.when };
}

export function dueReminders(now: Date = new Date()): { id: string; text: string; when: string }[] {
  const t = now.getTime();
  return toolState.reminders
    .filter((r) => !r.done && !r.notified && new Date(r.when).getTime() <= t)
    .map((r) => ({ id: r.id, text: r.text, when: r.when }));
}

export function markReminderNotified(id: string): void {
  const r = toolState.reminders.find((x) => x.id === id);
  if (r) r.notified = true;
  persistTools();
}

export function completeReminder(id: string): void {
  const r = toolState.reminders.find((x) => x.id === id);
  if (!r) throw new Error("UNKNOWN_REMINDER");
  r.done = true;
  persistTools();
}

export function listReminders(): { id: string; text: string; when: string; done: boolean }[] {
  return toolState.reminders
    .filter((r) => !r.done)
    .map((r) => ({ id: r.id, text: r.text, when: r.when, done: r.done }))
    .sort((a, b) => a.when.localeCompare(b.when));
}

// ---------------------------------------------------------------------------
// 12. Decision helper — crypto randomness, never rigged
// ---------------------------------------------------------------------------

function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 0) throw new Error("MAX_MUST_BE_POSITIVE");
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return (bytes[0] ?? 0) % maxExclusive;
}

export function flipCoin(): "heads" | "tails" {
  return secureRandomInt(2) === 0 ? "heads" : "tails";
}

export function rollDice(sides = 6, count = 1): { rolls: number[]; total: number } {
  if (sides < 2 || sides > 1000) throw new Error("DICE_SIDES_RANGE — 2..1000");
  if (count < 1 || count > 20) throw new Error("DICE_COUNT_RANGE — 1..20");
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) rolls.push(secureRandomInt(sides) + 1);
  return { rolls, total: rolls.reduce((a, b) => a + b, 0) };
}

export function pickOne<T>(items: T[]): T {
  if (!items.length) throw new Error("EMPTY_LIST");
  const picked = items[secureRandomInt(items.length)];
  if (picked === undefined) throw new Error("EMPTY_LIST");
  return picked;
}
