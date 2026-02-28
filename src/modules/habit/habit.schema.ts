import { z } from "zod";

export const createHabitSchema = z.object({
  title: z.string().min(3, "Judul habit minimal 3 karakter"),
});