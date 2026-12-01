// ANIS 3.0 — Toolbox: 12 local-first owner utilities in one panel.
// Daily quote · water tracker · 20-20-20 eye breaks · password generator ·
// JSON formatter · case converter · unit converter · safe calculator ·
// important dates · expense tracker · timed reminders (consent-gated
// notifications) · decision helper. Everything runs locally; nothing here
// calls a paid API or sends data anywhere.

import { useEffect, useState } from "react";
import {
  Coins,
  CalendarHeart,
  Calculator,
  Droplets,
  Dices,
  Eye,
  KeyRound,
  Quote as QuoteIcon,
  Bell,
  Braces,
  CaseSensitive,
  CheckCircle2,
  Ruler,
} from "lucide-react";
import {
  addExpense,
  addImportantDate,
  addReminder,
  calculatorClear,
  calculatorHistory,
  calculatorPush,
  completeReminder,
  convertCase,
  convertUnits,
  dailyQuote,
  dueReminders,
  evaluateExpression,
  expenseSummary,
  EXPENSE_CATEGORY_LIST,
  eyeBreakStatus,
  flipCoin,
  formatJson,
  generatePassword,
  initToolboxStorage,
  isoDate,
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

type ToolTab =
  | "quote"
  | "water"
  | "eyes"
  | "password"
  | "json"
  | "case"
  | "units"
  | "calc"
  | "dates"
  | "money"
  | "reminders"
  | "decide";

const TABS: Array<{ id: ToolTab; label: string; icon: typeof QuoteIcon }> = [
  { id: "quote", label: "Quote", icon: QuoteIcon },
  { id: "water", label: "Water", icon: Droplets },
  { id: "eyes", label: "Eye breaks", icon: Eye },
  { id: "password", label: "Password", icon: KeyRound },
  { id: "json", label: "JSON", icon: Braces },
  { id: "case", label: "Case", icon: CaseSensitive },
  { id: "units", label: "Units", icon: Ruler },
  { id: "calc", label: "Calculator", icon: Calculator },
  { id: "dates", label: "Dates", icon: CalendarHeart },
  { id: "money", label: "Expenses", icon: Coins },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "decide", label: "Decide", icon: Dices },
];

export function ToolboxPanel() {
  const [tab, setTab] = useState<ToolTab>("quote");
  const [, forceTick] = useState(0);
  const refresh = () => forceTick((n) => n + 1);

  const [waterGoalInput, setWaterGoalInput] = useState("2500");
  const [pwLength, setPwLength] = useState(16);
  const [pwSymbols, setPwSymbols] = useState(true);
  const [pw, setPw] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [caseInput, setCaseInput] = useState("");
  const [unitValue, setUnitValue] = useState("1");
  const [unitFrom, setUnitFrom] = useState("km");
  const [unitTo, setUnitTo] = useState("mi");
  const [calcInput, setCalcInput] = useState("");
  const [dateName, setDateName] = useState("");
  const [dateValue, setDateValue] = useState("");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState<string>("food");
  const [expenseNote, setExpenseNote] = useState("");
  const [budgetInput, setBudgetInput] = useState("");
  const [reminderText, setReminderText] = useState("");
  const [reminderWhen, setReminderWhen] = useState("");
  const [notifConsent, setNotifConsent] = useState<string>(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );
  const [pickItems, setPickItems] = useState("tea, coffee, walk");
  const [toolMsg, setToolMsg] = useState("");

  useEffect(() => {
    initToolboxStorage();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const due = dueReminders();
      if (!due.length) return;
      for (const r of due) {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          new Notification("ANIS reminder", { body: r.text });
        }
        markReminderNotified(r.id);
      }
      refresh();
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const requestNotifConsent = async () => {
    if (typeof Notification === "undefined") {
      setNotifConsent("unsupported");
      return;
    }
    const p = await Notification.requestPermission();
    setNotifConsent(p);
  };

  const quote = dailyQuote();
  const water = waterToday();
  const eyes = eyeBreakStatus();
  const pwStrength = pw ? passwordStrength(pw) : null;
  const calcHistory = calculatorHistory();
  const dates = listImportantDates();
  const money = expenseSummary();
  const reminders = listReminders();

  const calcResult = calcInput.trim() ? evaluateExpression(calcInput) : null;

  const doCalc = () => {
    if (!calcInput.trim()) return;
    const r = evaluateExpression(calcInput);
    if (r.ok) {
      calculatorPush(calcInput, String(r.result));
      setToolMsg(`${calcInput} = ${r.result}`);
      setCalcInput("");
      refresh();
    } else {
      setToolMsg(r.error ?? "Invalid expression.");
    }
  };

  const unitResult = convertUnits(Number(unitValue), unitFrom, unitTo);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-wrap gap-1">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setToolMsg("");
              }}
              className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] transition-colors ${
                tab === t.id
                  ? "border-primary bg-accent text-primary"
                  : "border-border bg-secondary/30 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3 w-3" />
              {t.label}
            </button>
          );
        })}
      </div>

      {toolMsg && (
        <p className="rounded-lg border border-border/60 bg-secondary/20 p-2 text-[11px] text-muted-foreground">
          {toolMsg}
        </p>
      )}

      {tab === "quote" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">DAILY MOTIVATION — {quote.date}</span>
          <p className="text-sm text-foreground">“{quote.quote}”</p>
          <p className="text-[10px] text-muted-foreground">
            Curated locally and deterministic per day — no network call, no fabricated quote
            attribution.
          </p>
        </section>
      )}

      {tab === "water" && (
        <section className="hud-card flex flex-col gap-3 p-4">
          <span className="hud-label">WATER TRACKER</span>
          <div className="h-3 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-cyan-400 transition-all"
              style={{ width: `${water.percent}%` }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {water.ml} ml of {water.goalMl} ml ({water.percent}%)
          </p>
          <div className="flex flex-wrap gap-2">
            {[150, 250, 500, 750].map((ml) => (
              <button
                key={ml}
                type="button"
                onClick={() => {
                  try {
                    logWater(ml);
                    setToolMsg(`Logged ${ml} ml.`);
                    refresh();
                  } catch (e) {
                    setToolMsg(e instanceof Error ? e.message : "Could not log water.");
                  }
                }}
                className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                +{ml} ml
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={waterGoalInput}
              onChange={(e) => setWaterGoalInput(e.target.value)}
              className="w-28 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
              placeholder="goal ml"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  setWaterGoal(Number(waterGoalInput));
                  setToolMsg("Daily water goal updated.");
                  refresh();
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Invalid goal.");
                }
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              SET GOAL (500–10000 ml)
            </button>
          </div>
        </section>
      )}

      {tab === "eyes" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">20-20-20 EYE BREAKS</span>
          <p className={`text-xs ${eyes.due ? "text-amber-300" : "text-emerald-300"}`}>
            {eyes.message}
          </p>
          <p className="text-[10px] text-muted-foreground">
            Every 20 minutes, look 20 feet away for 20 seconds. ANIS tracks it locally; it cannot
            see your screen.
          </p>
          <button
            type="button"
            onClick={() => {
              markEyeBreak();
              setToolMsg("Eye break marked. Good habit.");
              refresh();
            }}
            className="w-fit rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            I TOOK A BREAK
          </button>
        </section>
      )}

      {tab === "password" && (
        <section className="hud-card flex flex-col gap-3 p-4">
          <span className="hud-label">PASSWORD GENERATOR</span>
          <div className="flex flex-wrap items-center gap-2">
            <label className="font-mono text-[10px] text-muted-foreground">
              length {pwLength}
              <input
                type="range"
                min={8}
                max={128}
                value={pwLength}
                onChange={(e) => setPwLength(Number(e.target.value))}
                className="ml-2 w-40"
              />
            </label>
            <label className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
              <input
                type="checkbox"
                checked={pwSymbols}
                onChange={(e) => setPwSymbols(e.target.checked)}
              />
              symbols
            </label>
            <button
              type="button"
              onClick={() => {
                try {
                  const generated = generatePassword(pwLength, { symbols: pwSymbols });
                  setPw(generated);
                  setToolMsg(
                    "Generated with crypto.getRandomValues — shown only here, never stored.",
                  );
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Generation failed.");
                }
              }}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20"
            >
              GENERATE
            </button>
          </div>
          {pw && (
            <>
              <p className="break-all rounded-lg border border-border/60 bg-secondary/20 p-2 font-mono text-xs text-foreground">
                {pw}
              </p>
              {pwStrength && (
                <p className="text-[11px] text-muted-foreground">
                  Strength: {pwStrength.label} (~{pwStrength.entropyBits} bits of entropy)
                </p>
              )}
            </>
          )}
        </section>
      )}

      {tab === "json" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">JSON FORMATTER / VALIDATOR</span>
          <textarea
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            rows={5}
            placeholder='{"paste":"json here"}'
            className="w-full rounded-lg border border-border bg-background p-2 font-mono text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              const r = formatJson(jsonInput);
              setToolMsg(r.ok ? (r.result ?? "") : (r.error ?? "Invalid JSON."));
            }}
            className="w-fit rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            FORMAT
          </button>
        </section>
      )}

      {tab === "case" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">TEXT CASE CONVERTER</span>
          <input
            value={caseInput}
            onChange={(e) => setCaseInput(e.target.value)}
            placeholder="some text to convert"
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex flex-wrap gap-1.5">
            {(["camel", "snake", "kebab", "title", "upper", "lower"] as const).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setToolMsg(convertCase(caseInput, style))}
                className="rounded border border-border px-2 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {style}
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === "units" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">UNIT CONVERTER</span>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={unitValue}
              onChange={(e) => setUnitValue(e.target.value)}
              className="w-24 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              value={unitFrom}
              onChange={(e) => setUnitFrom(e.target.value)}
              className="w-16 rounded-lg border border-border bg-background px-2 py-1.5 text-center font-mono text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="text-xs text-muted-foreground">→</span>
            <input
              value={unitTo}
              onChange={(e) => setUnitTo(e.target.value)}
              className="w-16 rounded-lg border border-border bg-background px-2 py-1.5 text-center font-mono text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            {unitResult.ok ? `= ${unitResult.result}` : unitResult.error}
          </p>
          <p className="text-[10px] text-muted-foreground">
            Length mm cm m km in ft yd mi · weight mg g kg t oz lb · speed km/h m/s mph knot · data
            B KB MB GB TB · temperature C F K
          </p>
        </section>
      )}

      {tab === "calc" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">SAFE CALCULATOR (no eval)</span>
          <div className="flex flex-wrap gap-2">
            <input
              value={calcInput}
              onChange={(e) => setCalcInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doCalc()}
              placeholder="2 + 3 * (4 - 1) ^ 2"
              className="min-w-48 flex-1 rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={doCalc}
              className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-[11px] text-cyan-300 transition-colors hover:bg-cyan-500/20"
            >
              =
            </button>
          </div>
          {calcResult && (
            <p className="text-xs text-muted-foreground">
              {calcResult.ok ? `= ${calcResult.result}` : calcResult.error}
            </p>
          )}
          {calcHistory.length > 0 && (
            <div className="flex flex-col gap-1">
              {calcHistory.slice(0, 8).map((h, i) => (
                <div key={i} className="font-mono text-[10px] text-muted-foreground">
                  {h.expr} = {h.result}
                </div>
              ))}
              <button
                type="button"
                onClick={() => {
                  calculatorClear();
                  refresh();
                }}
                className="w-fit rounded border border-border px-2 py-0.5 font-mono text-[9px] text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                CLEAR HISTORY
              </button>
            </div>
          )}
        </section>
      )}

      {tab === "dates" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">IMPORTANT DATES</span>
          <div className="flex flex-wrap gap-2">
            <input
              value={dateName}
              onChange={(e) => setDateName(e.target.value)}
              placeholder="Name (e.g. Exam day)"
              className="min-w-40 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="date"
              value={dateValue}
              onChange={(e) => setDateValue(e.target.value)}
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  addImportantDate(dateName, dateValue);
                  setDateName("");
                  setToolMsg("Date saved. Yearly repeat is on by default.");
                  refresh();
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Could not save date.");
                }
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              ADD
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {dates.length === 0 && (
              <p className="text-[11px] text-muted-foreground">No dates saved yet.</p>
            )}
            {dates.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-secondary/20 px-2 py-1.5"
              >
                <span className="text-xs text-foreground">{d.name}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{d.date}</span>
                <span className="ml-auto font-mono text-[10px] text-cyan-300">
                  {d.daysLeft === 0 ? "TODAY" : `${d.daysLeft} d left`}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "money" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">EXPENSE TRACKER — {isoDate().slice(0, 7)}</span>
          <div className="flex flex-wrap gap-2">
            <input
              value={expenseAmount}
              onChange={(e) => setExpenseAmount(e.target.value)}
              placeholder="₹ amount"
              inputMode="decimal"
              className="w-24 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <select
              value={expenseCategory}
              onChange={(e) => setExpenseCategory(e.target.value)}
              className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none"
            >
              {EXPENSE_CATEGORY_LIST.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              value={expenseNote}
              onChange={(e) => setExpenseNote(e.target.value)}
              placeholder="note"
              className="min-w-32 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  addExpense(Number(expenseAmount), expenseCategory, expenseNote);
                  setExpenseAmount("");
                  setExpenseNote("");
                  setToolMsg("Expense logged.");
                  refresh();
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Could not log expense.");
                }
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              LOG
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={budgetInput}
              onChange={(e) => setBudgetInput(e.target.value)}
              placeholder="monthly budget"
              inputMode="decimal"
              className="w-32 rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  setMonthlyBudget(Number(budgetInput));
                  setBudgetInput("");
                  setToolMsg("Budget saved.");
                  refresh();
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Invalid budget.");
                }
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              SET BUDGET
            </button>
          </div>
          <div className="rounded-lg border border-border/60 bg-secondary/20 p-2 text-[11px] text-muted-foreground">
            <div>
              Total this month: <span className="text-foreground">{money.total}</span>
              {money.budget > 0 && ` · Budget ${money.budget} · Remaining ${money.remaining}`}
            </div>
            {money.overBudget && (
              <div className="mt-0.5 text-rose-300">Over budget this month.</div>
            )}
            <div className="mt-1 flex flex-wrap gap-2">
              {Object.entries(money.byCategory).map(([c, v]) => (
                <span key={c}>
                  {c}: <span className="text-foreground">{v}</span>
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === "reminders" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">TIMED REMINDERS</span>
          {notifConsent !== "granted" && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2 text-[11px] text-amber-200">
              {notifConsent === "unsupported"
                ? "This browser does not support notifications — reminders will still be listed here."
                : "Reminders are saved and listed regardless, but pop-up notifications need your one-tap consent."}
              {notifConsent !== "unsupported" && (
                <button
                  type="button"
                  onClick={() => void requestNotifConsent()}
                  className="ml-2 rounded border border-amber-400/50 px-1.5 py-0.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20"
                >
                  ALLOW NOTIFICATIONS
                </button>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <input
              value={reminderText}
              onChange={(e) => setReminderText(e.target.value)}
              placeholder="Remind me to…"
              className="min-w-40 flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <input
              type="datetime-local"
              value={reminderWhen}
              onChange={(e) => setReminderWhen(e.target.value)}
              className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => {
                try {
                  addReminder(reminderText, new Date(reminderWhen).toISOString());
                  setReminderText("");
                  setToolMsg("Reminder saved locally.");
                  refresh();
                } catch (e) {
                  setToolMsg(e instanceof Error ? e.message : "Could not save reminder.");
                }
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              ADD
            </button>
          </div>
          <div className="flex flex-col gap-1">
            {reminders.length === 0 && (
              <p className="text-[11px] text-muted-foreground">No active reminders.</p>
            )}
            {reminders.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-2 rounded-lg border border-border/60 bg-secondary/20 px-2 py-1.5"
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 cursor-pointer ${
                    dueReminders().some((d) => d.id === r.id)
                      ? "text-amber-300"
                      : "text-muted-foreground"
                  }`}
                  onClick={() => {
                    try {
                      completeReminder(r.id);
                      refresh();
                    } catch {
                      setToolMsg("Unknown reminder.");
                    }
                  }}
                />
                <span className="text-xs text-foreground">{r.text}</span>
                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                  {new Date(r.when).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "decide" && (
        <section className="hud-card flex flex-col gap-2 p-4">
          <span className="hud-label">DECISION HELPER</span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setToolMsg(`Coin: ${flipCoin()}`);
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              FLIP COIN
            </button>
            <button
              type="button"
              onClick={() => {
                const r = rollDice(6, 2);
                setToolMsg(`Dice: ${r.rolls.join(" + ")} = ${r.total}`);
              }}
              className="rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              ROLL 2d6
            </button>
          </div>
          <input
            value={pickItems}
            onChange={(e) => setPickItems(e.target.value)}
            placeholder="option one, option two, option three"
            className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="button"
            onClick={() => {
              const items = pickItems
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
              try {
                setToolMsg(`Picked: ${pickOne(items)}`);
              } catch (e) {
                setToolMsg(e instanceof Error ? e.message : "Empty list.");
              }
            }}
            className="w-fit rounded-lg border border-border px-3 py-1.5 font-mono text-[11px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            PICK ONE
          </button>
          <p className="text-[10px] text-muted-foreground">
            Uses crypto-quality randomness — never rigged, never a model call.
          </p>
        </section>
      )}
    </div>
  );
}
