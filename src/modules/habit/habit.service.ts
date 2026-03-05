import { prisma } from "../../lib/prisma";

// ─────────────────────────────────────────
// ANALYTICS — Types & Enums
// ─────────────────────────────────────────

enum LogStatus {
  Done    = "done",
  Missed  = "missed",
  Skipped = "skipped",
}

interface HabitLog {
  habitId: string;
  date: string; // format: "YYYY-MM-DD"
  status: LogStatus;
}

interface HabitScore {
  habitId: string;
  streak: number;
  consistencyRate: number; // 0–100 (%)
  riskScore: number;       // 0–100
}

type RiskLevel = "safe" | "warning" | "danger";

type HabitScoreResult = HabitScore & {
  riskLevel: RiskLevel;
  summary: string;
};

// ─────────────────────────────────────────
// ANALYTICS — Helper Functions
// ─────────────────────────────────────────

function isDone(log: HabitLog): boolean {
  return log.status === LogStatus.Done;
}

function isMissed(log: HabitLog): boolean {
  return log.status === LogStatus.Missed;
}

/**
 * Hitung streak:
 * - streak naik tiap hari "done"
 * - 1x missed dalam 7 hari terakhir → streak turun 50%
 * - 2x missed berturut-turut → streak reset ke 0
 */
function calculateStreak(logs: HabitLog[]): number {
  let streak = 0;

  for (let i = 0; i < logs.length; i++) {
    const current = logs[i]!;
    const prev    = logs[i - 1];

    if (i > 0 && isMissed(current) && isMissed(prev!)) {
      streak = 0;
      continue;
    }

    if (isDone(current)) streak++;
  }

  const last7 = logs.slice(-7);
  const missedCount = last7.filter(isMissed).length;
  const hasConsecutiveMissed = last7.some(
    (log, i) => i > 0 && isMissed(log) && isMissed(last7[i - 1]!)
  );

  if (missedCount === 1 && !hasConsecutiveMissed) {
    streak = Math.floor(streak * 0.5);
  }

  return streak;
}

/**
 * Hitung consistency rate: jumlah "done" / target per periode × 100
 */
function calculateConsistencyRate(logs: HabitLog[], targetPerWeek: number): number {
  const totalDays   = logs.length;
  const totalDone   = logs.filter(isDone).length;
  const totalTarget = Math.ceil((totalDays / 7) * targetPerWeek);

  if (totalTarget === 0) return 0;

  return Math.min(100, Math.round((totalDone / totalTarget) * 100));
}

/**
 * Hitung risk score (0–100):
 * Base: 100 - consistencyRate
 * +15 : ada 2 missed berturut-turut
 * +10 : tren menurun (lebih banyak missed di paruh akhir)
 */
function calculateRiskScore(logs: HabitLog[], consistencyRate: number): number {
  let risk = 100 - consistencyRate;

  const hasConsecutiveMissed = logs.some(
    (log, i) => i > 0 && isMissed(log) && isMissed(logs[i - 1]!)
  );
  if (hasConsecutiveMissed) risk += 15;

  const half       = Math.floor(logs.length / 2);
  const firstHalf  = logs.slice(0, half).filter(isDone).length;
  const secondHalf = logs.slice(half).filter(isDone).length;
  if (secondHalf < firstHalf) risk += 10;

  return Math.min(100, Math.max(0, Math.round(risk)));
}

function getRiskLevel(riskScore: number): RiskLevel {
  if (riskScore <= 30) return "safe";
  if (riskScore <= 60) return "warning";
  return "danger";
}

function analyzeHabit(
  habit: { id: string; targetPerWeek: number },
  logs: HabitLog[]
): HabitScoreResult {
  const relevantLogs    = logs.filter((l) => l.habitId === habit.id);
  const streak          = calculateStreak(relevantLogs);
  const consistencyRate = calculateConsistencyRate(relevantLogs, habit.targetPerWeek);
  const riskScore       = calculateRiskScore(relevantLogs, consistencyRate);
  const riskLevel       = getRiskLevel(riskScore);

  const summary =
    riskLevel === "safe"
      ? `✅ Bagus! Konsistensimu ${consistencyRate}% dengan streak ${streak} hari.`
      : riskLevel === "warning"
      ? `⚠️  Waspada! Konsistensimu ${consistencyRate}%, pertahankan!`
      : `🚨 Berisiko! Konsistensimu hanya ${consistencyRate}%, perlu perbaikan.`;

  return { habitId: habit.id, streak, consistencyRate, riskScore, riskLevel, summary };
}

// ─────────────────────────────────────────
// SERVICE
// ─────────────────────────────────────────

export const HabitService = {
  async create(title: string, userId: string) {
    return prisma.habit.create({
      data: {
        title,
        userId
      }
    });
  },

  async getAll(userId: string, options: {
    page?: number;
    limit?: number;
    status?: 'all' | 'completed' | 'pending';
    search?: string;
  } = {}) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 10));
    const skip = (page - 1) * limit;

    const where: any = { userId };

    if (options.status === 'completed') where.isCompleted = true;
    else if (options.status === 'pending') where.isCompleted = false;

    if (options.search?.trim()) {
      where.title = { contains: options.search.trim(), mode: 'insensitive' };
    }

    const [data, total] = await Promise.all([
      prisma.habit.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.habit.count({ where }),
    ]);

    return {
      data,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async toggleStatus(id: string, userId: string) {
    const habit = await prisma.habit.findFirst({
      where: { id, userId }
    });

    if (!habit) throw new Error("Habit not found");

    return prisma.habit.update({
      where: { id },
      data: { isCompleted: !habit.isCompleted }
    });
  },

  async delete(id: string, userId: string) {
    // Kita gunakan deleteMany agar bisa memfilter berdasarkan id DAN userId sekaligus
    // Ini lebih aman untuk memastikan user hanya bisa hapus miliknya sendiri
    const result = await prisma.habit.deleteMany({
      where: {
        id,
        userId
      }
    });

    if (result.count === 0) throw new Error("Habit not found or unauthorized");

    return { success: true };
  },

  async getAnalytics(id: string, userId: string) {
    const habit = await prisma.habit.findFirst({
      where: { id, userId },
    });

    if (!habit) throw new Error("Habit not found or unauthorized");

    // Ambil semua habit milik user untuk menghitung statistik umum
    const allHabits = await prisma.habit.findMany({ where: { userId } });

    const total     = allHabits.length;
    const completed = allHabits.filter((h) => h.isCompleted).length;
    const pending   = total - completed;
    const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);

    const riskScore = Math.min(100, Math.max(0, 100 - completionRate));
    const riskLevel = getRiskLevel(riskScore);

    const summary =
      riskLevel === "safe"
        ? `✅ Bagus! Tingkat penyelesaianmu ${completionRate}%.`
        : riskLevel === "warning"
        ? `⚠️  Waspada! Tingkat penyelesaianmu ${completionRate}%, pertahankan!`
        : `🚨 Berisiko! Tingkat penyelesaianmu hanya ${completionRate}%, perlu perbaikan.`;

    return {
      habitId:        habit.id,
      habitTitle:     habit.title,
      isCompleted:    habit.isCompleted,
      totalHabits:    total,
      completedHabits: completed,
      pendingHabits:  pending,
      completionRate,
      riskScore,
      riskLevel,
      summary,
    };
  },
};
