// ============================================================
// HABIT ANALYTICS — TypeScript Exercise
// Melatih: Interface, Enum, Union, Utility Type, Pure Function, Type Guard
// ============================================================

// ─────────────────────────────────────────
// 1. ENUM
// ─────────────────────────────────────────

enum LogStatus {
  Done    = "done",
  Missed  = "missed",
  Skipped = "skipped",
}

// ─────────────────────────────────────────
// 2. INTERFACES
// ─────────────────────────────────────────

interface Habit {
  id: string;
  name: string;
  targetPerWeek: number;
  createdAt: Date;
}

interface HabitLog {
  habitId: string;
  date: string;   // format: "YYYY-MM-DD"
  status: LogStatus;
}

interface HabitScore {
  habitId: string;
  streak: number;
  consistencyRate: number; // 0–100 (%)
  riskScore: number;       // 0–100
}

// ─────────────────────────────────────────
// 3. UNION TYPE
// ─────────────────────────────────────────

type RiskLevel = "safe" | "warning" | "danger";

type HabitScoreResult = HabitScore & {
  riskLevel: RiskLevel;
  summary: string;
};

// ─────────────────────────────────────────
// 4. UTILITY TYPES
// ─────────────────────────────────────────

// Habit yang sudah tersimpan tidak boleh diubah
type ReadonlyHabit = Readonly<Habit>;

// Saat membuat habit baru, id & createdAt belum ada
type NewHabit = Omit<Habit, "id" | "createdAt">;

// Untuk update partial
type HabitUpdate = Partial<Pick<Habit, "name" | "targetPerWeek">>;

// ─────────────────────────────────────────
// 5. TYPE GUARDS
// ─────────────────────────────────────────

function isHabitLog(value: unknown): value is HabitLog {
  return (
    typeof value === "object" &&
    value !== null &&
    "habitId" in value &&
    "date" in value &&
    "status" in value &&
    Object.values(LogStatus).includes((value as HabitLog).status)
  );
}

function isDone(log: HabitLog): boolean {
  return log.status === LogStatus.Done;
}

function isMissed(log: HabitLog): boolean {
  return log.status === LogStatus.Missed;
}

// ─────────────────────────────────────────
// 6. PURE FUNCTIONS
// ─────────────────────────────────────────

/**
 * Hitung streak pintar:
 * - Normal: streak naik tiap hari "done"
 * - 1x missed dalam 7 hari terakhir → streak turun 50%
 * - 2x missed berturut-turut → streak reset ke 0
 */
function calculateStreak(logs: HabitLog[]): number {
  let streak = 0;

  for (let i = 0; i < logs.length; i++) {
    const current = logs[i];
    const prev    = logs[i - 1];

    // Reset jika 2 missed berturut-turut
    if (i > 0 && isMissed(current) && isMissed(prev)) {
      streak = 0;
      continue;
    }

    if (isDone(current)) {
      streak++;
    }
  }

  // Cek jika ada 1x missed dalam 7 log terakhir (tanpa 2 berturut)
  const last7 = logs.slice(-7);
  const missedCount = last7.filter(isMissed).length;
  const hasConsecutiveMissed = last7.some(
    (log, i) => i > 0 && isMissed(log) && isMissed(last7[i - 1])
  );

  if (missedCount === 1 && !hasConsecutiveMissed) {
    streak = Math.floor(streak * 0.5);
  }

  return streak;
}

/**
 * Hitung consistency rate:
 * jumlah "done" / target per periode × 100
 */
function calculateConsistencyRate(
  logs: HabitLog[],
  targetPerWeek: number
): number {
  const totalDays    = logs.length;
  const totalDone    = logs.filter(isDone).length;
  const totalTarget  = Math.ceil((totalDays / 7) * targetPerWeek);

  if (totalTarget === 0) return 0;

  const rate = (totalDone / totalTarget) * 100;
  return Math.min(100, Math.round(rate));
}

/**
 * Hitung risk score (0–100):
 * Base  : 100 - consistencyRate
 * +15   : ada 2 missed berturut-turut
 * +10   : tren menurun (lebih banyak missed di paruh akhir log)
 */
function calculateRiskScore(
  logs: HabitLog[],
  consistencyRate: number
): number {
  let risk = 100 - consistencyRate;

  // Penalti: 2 missed berturut-turut
  const hasConsecutiveMissed = logs.some(
    (log, i) => i > 0 && isMissed(log) && isMissed(logs[i - 1])
  );
  if (hasConsecutiveMissed) risk += 15;

  // Penalti: tren menurun
  const half     = Math.floor(logs.length / 2);
  const firstHalf  = logs.slice(0, half).filter(isDone).length;
  const secondHalf = logs.slice(half).filter(isDone).length;
  if (secondHalf < firstHalf) risk += 10;

  return Math.min(100, Math.max(0, Math.round(risk)));
}

/**
 * Tentukan level risiko dari score
 */
function getRiskLevel(riskScore: number): RiskLevel {
  if (riskScore <= 30) return "safe";
  if (riskScore <= 60) return "warning";
  return "danger";
}

/**
 * Fungsi utama: hitung semua score untuk satu habit
 */
function analyzeHabit(
  habit: ReadonlyHabit,
  logs: HabitLog[]
): HabitScoreResult {
  const relevantLogs   = logs.filter((l) => l.habitId === habit.id);
  const streak         = calculateStreak(relevantLogs);
  const consistencyRate = calculateConsistencyRate(relevantLogs, habit.targetPerWeek);
  const riskScore      = calculateRiskScore(relevantLogs, consistencyRate);
  const riskLevel      = getRiskLevel(riskScore);

  const summary =
    riskLevel === "safe"
      ? `✅ Bagus! Konsistensimu ${consistencyRate}% dengan streak ${streak} hari.`
      : riskLevel === "warning"
      ? `⚠️  Waspada! Konsistensimu ${consistencyRate}%, pertahankan!`
      : `🚨 Berisiko! Konsistensimu hanya ${consistencyRate}%, perlu perbaikan.`;

  return { habitId: habit.id, streak, consistencyRate, riskScore, riskLevel, summary };
}

// ─────────────────────────────────────────
// 7. DEMO / TEST
// ─────────────────────────────────────────

const myHabit: ReadonlyHabit = {
  id: "habit-1",
  name: "Olahraga",
  targetPerWeek: 4,
  createdAt: new Date("2026-02-01"),
};

// Contoh dari soal: done, done, missed, done, missed, missed, done
const logs: HabitLog[] = [
  { habitId: "habit-1", date: "2026-02-22", status: LogStatus.Done },
  { habitId: "habit-1", date: "2026-02-23", status: LogStatus.Done },
  { habitId: "habit-1", date: "2026-02-24", status: LogStatus.Missed },
  { habitId: "habit-1", date: "2026-02-25", status: LogStatus.Done },
  { habitId: "habit-1", date: "2026-02-26", status: LogStatus.Missed },
  { habitId: "habit-1", date: "2026-02-27", status: LogStatus.Missed },
  { habitId: "habit-1", date: "2026-02-28", status: LogStatus.Done },
];

const result = analyzeHabit(myHabit, logs);

console.log("=== HABIT SCORE RESULT ===");
console.log(`Habit      : ${myHabit.name}`);
console.log(`Streak     : ${result.streak} hari`);
console.log(`Consistency: ${result.consistencyRate}%`);
console.log(`Risk Score : ${result.riskScore} / 100`);
console.log(`Risk Level : ${result.riskLevel.toUpperCase()}`);
console.log(`Summary    : ${result.summary}`);

// Type guard demo
const rawInput: unknown = { habitId: "habit-1", date: "2026-02-28", status: "done" };
if (isHabitLog(rawInput)) {
  console.log("\n✅ rawInput adalah HabitLog yang valid:", rawInput);
}

// Utility type demo
const newHabit: NewHabit = { name: "Membaca", targetPerWeek: 5 };
const update: HabitUpdate = { targetPerWeek: 6 };
console.log("\nNewHabit  :", newHabit);
console.log("HabitUpdate:", update);
