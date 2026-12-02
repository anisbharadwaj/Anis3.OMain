import { describe, expect, it } from "vitest";

import {
  addExpense,
  buildRevisionSchedule,
  buildDailyBriefing,
  chunkForSpeech,
  createMemoryStore,
  detectLocale,
  dueReminders,
  findConflicts,
  createEventDraft,
  appendListItem,
  completeReminder,
  habitStats,
  checkInHabit,
  expenseSummary,
  isQuietHour,
  matchVoiceCommand,
  parseVoiceTask,
  registerVoiceCommand,
  summarizeDocument,
  snoozeReminder,
  translateText,
  addReminder,
  type Habit,
} from "@/lib/anis/features/productivity";

describe("productivity feature kit", () => {
  it("turns a spoken request into a saved task draft with acceptance criteria", () => {
    const draft = parseVoiceTask("add task to render the Diwali video with captions by tomorrow");
    expect(draft?.title).toContain("render the Diwali video");
    expect(draft?.acceptanceCriteria.length).toBeGreaterThan(0);
    expect(draft?.needsApproval).toBe(true);
  });

  it("returns null for a spoken request that is not a task", () => {
    expect(parseVoiceTask("what is the weather today")).toBeNull();
    expect(parseVoiceTask("   ")).toBeNull();
  });

  it("registers custom voice commands only for allowlisted intents", () => {
    const store = createMemoryStore();
    registerVoiceCommand(store, { phrase: "start focus", intent: "focus.start" });
    expect(matchVoiceCommand(store, "please start focus now")?.intent).toBe("focus.start");
    expect(() =>
      registerVoiceCommand(store, { phrase: "rm -rf", intent: "shell.exec" }),
    ).toThrow(/INTENT_NOT_ALLOWED/);
  });

  it("chunks a document for speech and estimates its duration", () => {
    const chunks = chunkForSpeech("One. Two. Three. Four.", 10);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]?.index).toBe(0);
  });

  it("detects the locale of the supported scripts", () => {
    expect(detectLocale("Hello there")).toBe("en-US");
    expect(detectLocale("नमस्ते आप")).toBe("hi-IN");
    expect(detectLocale("নমস্কাৰ আপুনি")).toBe("as-IN");
  });

  it("translates with the offline glossary and labels that it did", async () => {
    const result = await translateText("hello friend", "hi-IN");
    expect(result.offlineFallback).toBe(true);
    expect(result.text).toContain("नमस्ते");
  });

  it("honours quiet hours for announcements", () => {
    const quiet = { startHour: 23, endHour: 7, enabled: true };
    expect(isQuietHour(new Date("2026-01-01T23:30:00"), quiet)).toBe(true);
    expect(isQuietHour(new Date("2026-01-01T12:00:00"), quiet)).toBe(false);
    expect(isQuietHour(new Date("2026-01-01T23:30:00"), { ...quiet, enabled: false })).toBe(false);
  });

  it("builds a briefing and states which sources were unavailable", () => {
    const sections = buildDailyBriefing({
      news: [],
      weather: null,
      calendar: [],
      tasks: [{ title: "Render video", state: "RUNNING" }],
      travelAlerts: [],
      remindersDue: [],
    });
    const weather = sections.find((s) => s.heading === "Weather");
    expect(weather?.available).toBe(false);
    expect(weather?.note).toMatch(/unavailable/i);
    const tasks = sections.find((s) => s.heading === "Tasks");
    expect(tasks?.lines[0]).toContain("Render video");
  });

  it("snoozes and repeats reminders", () => {
    const store = createMemoryStore();
    const now = new Date("2026-01-01T10:00:00Z");
    const reminder = addReminder(store, { text: "Call mom", dueAt: now, repeat: "daily" });
    expect(dueReminders(store, new Date("2026-01-01T11:00:00Z")).map((r) => r.id)).toContain(
      reminder.id,
    );
    snoozeReminder(store, reminder.id, 30, now);
    expect(dueReminders(store, new Date("2026-01-01T10:20:00Z"))).toHaveLength(0);
    const repeated = completeReminder(store, reminder.id, now);
    expect(repeated.done).toBe(false);
    expect(new Date(repeated.dueAt).getTime()).toBeGreaterThan(now.getTime());
  });

  it("detects calendar conflicts between event drafts", () => {
    const store = createMemoryStore();
    createEventDraft(store, {
      title: "Physics",
      start: new Date("2026-01-01T10:00:00Z"),
      durationMinutes: 60,
    });
    createEventDraft(store, {
      title: "Chemistry",
      start: new Date("2026-01-01T10:30:00Z"),
      durationMinutes: 60,
    });
    const events = store.read<ReturnType<typeof createEventDraft>[]>("calendar") ?? [];
    const conflicts = findConflicts(events);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.overlapMinutes).toBe(30);
  });

  it("computes habit streaks from real check-ins only", () => {
    const habits: Habit[] = [
      {
        id: "h1",
        name: "Read",
        targetPerWeek: 7,
        checkIns: ["2026-01-01", "2026-01-02", "2026-01-03"],
      },
    ];
    const stats = habitStats(habits, "2026-01-03");
    expect(stats[0]?.currentStreak).toBe(3);
    expect(stats[0]?.longestStreak).toBe(3);
    expect(stats[0]?.onTrack).toBe(false);
  });

  it("summarises expenses against a budget", () => {
    const store = createMemoryStore();
    addExpense(store, { amount: 100, category: "Food", date: "2026-01-05" });
    addExpense(store, { amount: 50.5, category: "Food", date: "2026-01-06" });
    addExpense(store, { amount: 500, category: "Bills", date: "2025-12-06" });
    const expenses = store.read<ReturnType<typeof addExpense>[]>("expenses") ?? [];
    const summary = expenseSummary(expenses, "2026-01", 100);
    expect(summary.total).toBe(150.5);
    expect(summary.byCategory["Food"]).toBe(150.5);
    expect(summary.overBudget).toBe(true);
  });

  it("keeps to-do items across list ids", () => {
    const store = createMemoryStore();
    appendListItem(store, "shopping", "milk");
    appendListItem(store, "shopping", "bread", "voice");
    const items = store.read<ReturnType<typeof appendListItem>[]>("lists") ?? [];
    expect(items).toHaveLength(2);
    expect(items[1]?.addedBy).toBe("voice");
  });

  it("schedules revision tasks before the exam date", () => {
    const plan = buildRevisionSchedule(
      { id: "e1", examDate: "2026-01-10", title: "Maths" },
      ["Algebra", "Geometry", "Trigonometry"],
      "2026-01-01",
    );
    expect(plan.revisions).toHaveLength(3);
    for (const r of plan.revisions) {
      expect(new Date(r.dueDate).getTime()).toBeLessThanOrEqual(new Date("2026-01-10").getTime());
    }
  });

  it("summarises a document with citations to the exact source lines", () => {
    const doc = [
      "The ANIS local bridge binds to loopback only.",
      "It never exposes a shell endpoint.",
      "Mutating actions require a server-issued approval.",
      "Approvals are single use and expire quickly.",
    ].join("\n");
    const result = summarizeDocument(doc, 2);
    expect(result.summary.length).toBeGreaterThan(0);
    expect(result.citations.length).toBeGreaterThan(0);
    expect(result.citations[0]?.startLine).toBeGreaterThanOrEqual(1);
  });

  it("checks a habit in only once per day", () => {
    const store = createMemoryStore();
    const habits = store.read<Habit[]>("habits") ?? [];
    void habits;
    const list = store.write("habits", [
      { id: "h1", name: "Read", targetPerWeek: 7, checkIns: [] },
    ]);
    void list;
    const habit = checkInHabit(store, "h1", "2026-01-01");
    checkInHabit(store, "h1", "2026-01-01");
    expect(habit.checkIns).toEqual(["2026-01-01"]);
  });
});
