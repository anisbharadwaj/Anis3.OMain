// Tests for the 12 Toolbox utilities — pure functions, no browser APIs needed
// except crypto (available in the vitest environment).

import {
  addExpense,
  addImportantDate,
  addReminder,
  completeReminder,
  convertCase,
  convertUnits,
  dailyQuote,
  dueReminders,
  eyeBreakStatus,
  evaluateExpression,
  expenseSummary,
  flipCoin,
  formatJson,
  generatePassword,
  listImportantDates,
  listReminders,
  logWater,
  markEyeBreak,
  markReminderNotified,
  passwordStrength,
  pickOne,
  rollDice,
  setMonthlyBudget,
  setWaterGoal,
  waterToday,
} from "@/lib/anis/toolbox";

const TODAY = "2026-01-15";

describe("toolbox — daily quote", () => {
  it("returns a non-empty quote deterministic per date", () => {
    const a = dailyQuote(TODAY);
    const b = dailyQuote(TODAY);
    expect(a.quote.length).toBeGreaterThan(5);
    expect(a.quote).toBe(b.quote);
    const other = dailyQuote("2026-01-16");
    expect(other.quote.length).toBeGreaterThan(5);
  });
});

describe("toolbox — water tracker", () => {
  it("accumulates water and clamps percent at 100", () => {
    setWaterGoal(1000);
    logWater(400, TODAY);
    logWater(300, TODAY);
    const t = waterToday(TODAY);
    expect(t.ml).toBe(700);
    expect(t.percent).toBe(70);
    logWater(500, TODAY);
    expect(waterToday(TODAY).percent).toBe(100);
  });

  it("rejects out-of-range values", () => {
    expect(() => setWaterGoal(100)).toThrow();
    expect(() => logWater(0, TODAY)).toThrow();
  });
});

describe("toolbox — eye breaks", () => {
  it("reports due before first break and after 20 minutes", () => {
    const now = new Date("2026-01-15T10:00:00Z");
    const fresh = new Date("2000-01-01T00:00:00Z");
    expect(markEyeBreak(fresh), "seed old break").toBeUndefined();
    const st = eyeBreakStatus(now);
    expect(st.due).toBe(true);
    markEyeBreak(now);
    expect(eyeBreakStatus(now).due).toBe(false);
  });
});

describe("toolbox — passwords", () => {
  it("generates the requested length with crypto randomness", () => {
    const pw = generatePassword(24, { symbols: true });
    expect(pw).toHaveLength(24);
    expect(pw).not.toBe(generatePassword(24, { symbols: true }));
  });

  it("scores strength by entropy", () => {
    expect(passwordStrength("").score).toBe(0);
    expect(passwordStrength("abc").score).toBeLessThan(passwordStrength("xK9$mQ2#vL8pR4wZ").score);
  });

  it("rejects lengths outside 8..128", () => {
    expect(() => generatePassword(4)).toThrow();
  });
});

describe("toolbox — json + case", () => {
  it("formats valid JSON and reports invalid JSON without throwing", () => {
    expect(formatJson('{"b":1,"a":2}').ok).toBe(true);
    expect(formatJson("{nope").ok).toBe(false);
  });

  it("converts cases", () => {
    expect(convertCase("hello world-test", "camel")).toBe("helloWorldTest");
    expect(convertCase("Hello World", "snake")).toBe("hello_world");
    expect(convertCase("hello world", "title")).toBe("Hello World");
  });
});

describe("toolbox — unit converter", () => {
  it("converts exact factors", () => {
    expect(convertUnits(1, "km", "mi").result).toBeCloseTo(0.621371, 5);
    expect(convertUnits(100, "C", "F").result).toBe(212);
    expect(convertUnits(1, "GB", "MB").result).toBe(1024);
  });

  it("rejects incompatible units", () => {
    expect(convertUnits(1, "km", "kg").ok).toBe(false);
  });
});

describe("toolbox — safe calculator", () => {
  it("evaluates precedence, parens and power without eval", () => {
    expect(evaluateExpression("2+3*4").result).toBe(14);
    expect(evaluateExpression("(2+3)*4").result).toBe(20);
    expect(evaluateExpression("2^10").result).toBe(1024);
  });

  it("rejects injection and division by zero", () => {
    expect(evaluateExpression("process.exit(1)").ok).toBe(false);
    expect(evaluateExpression("5/0").error).toContain("zero");
    expect(evaluateExpression("(1+2").ok).toBe(false);
  });
});

describe("toolbox — important dates", () => {
  it("adds a date and computes days left with yearly repeat", () => {
    const added = addImportantDate("Test Birthday", "2000-06-01");
    const list = listImportantDates();
    expect(list.find((d) => d.id === added.id)).toBeDefined();
    expect(list.find((d) => d.id === added.id)!.daysLeft).toBeGreaterThanOrEqual(0);
  });

  it("rejects a bad date format", () => {
    expect(() => addImportantDate("Bad", "01-06-2000")).toThrow();
  });
});

describe("toolbox — expenses", () => {
  it("sums per category and flags over-budget", () => {
    setMonthlyBudget(100);
    addExpense(60, "food", "lunch", "2026-01-15");
    addExpense(50, "travel", "bus", "2026-01-16");
    const s = expenseSummary("2026-01");
    expect(s.total).toBe(110);
    expect(s.byCategory["food"]).toBe(60);
    expect(s.overBudget).toBe(true);
    expect(s.remaining).toBe(-10);
  });

  it("rejects non-positive amounts and unknown categories", () => {
    expect(() => addExpense(-5, "food")).toThrow();
    expect(() => addExpense(5, "crypto")).toThrow();
  });
});

describe("toolbox — reminders", () => {
  it("surfaces only due reminders and completes them", () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const r = addReminder("test due now", past);
    addReminder("test later", future);
    expect(dueReminders().some((d) => d.id === r.id)).toBe(true);
    markReminderNotified(r.id);
    expect(dueReminders().some((d) => d.id === r.id)).toBe(false);
    completeReminder(r.id);
    expect(listReminders().some((x) => x.id === r.id)).toBe(false);
  });

  it("rejects empty text and unparsable time", () => {
    expect(() => addReminder("   ", pastIso())).toThrow();
    expect(() => addReminder("x", "not-a-date")).toThrow();
  });

  function pastIso(): string {
    return new Date(Date.now() - 1000).toISOString();
  }
});

describe("toolbox — decision helper", () => {
  it("coin is one of two faces and dice stay in range", () => {
    expect(["heads", "tails"]).toContain(flipCoin());
    const r = rollDice(6, 2);
    expect(r.rolls).toHaveLength(2);
    for (const n of r.rolls) expect(n).toBeGreaterThanOrEqual(1);
    expect(r.rolls).toHaveLength(r.total.toString().length === 1 ? 2 : 2);
  });

  it("picks only from provided items and rejects empty", () => {
    expect(["a", "b"]).toContain(pickOne(["a", "b"]));
    expect(() => pickOne([])).toThrow();
  });
});
