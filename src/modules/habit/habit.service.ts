import { prisma } from "../../lib/prisma";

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
  }
}; // Pastikan tutup bracket objeknya benar