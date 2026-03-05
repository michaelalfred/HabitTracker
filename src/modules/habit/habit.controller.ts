import { Elysia, t } from "elysia";
import { authPlugin } from "../../lib/auth";
import { HabitService } from "./habit.service";

export const habitController = new Elysia({ prefix: "/habits" })
  .use(authPlugin)
  // Proteksi di level controller
  .onBeforeHandle(({ user, set }) => {
    if (!user) {
      set.status = 401;
      return { error: "Unauthorized: Token invalid atau tidak ditemukan" };
    }
  })
  .get("/", async ({ user, query }) => {
    const page  = query.page  ? Number(query.page)  : 1;
    const limit = query.limit ? Number(query.limit) : 10;
    const status = (query.status as 'all' | 'completed' | 'pending') ?? 'all';
    const search = query.search as string | undefined;

    return HabitService.getAll(user!.id, { page, limit, status, search });
  })
  .post("/", async ({ body, user, set }) => {
    if (!user?.id) {
      set.status = 401;
      return { error: "User ID tidak ditemukan dalam token" };
    }

    return await HabitService.create(body.title, user.id);
  }, {
    body: t.Object({
      title: t.String({ minLength: 3, error: "Judul habit minimal 3 karakter" })
    })
  }).patch("/:id/toggle", ({ params: { id }, user }) => {
    return HabitService.toggleStatus(id, user!.id);
  })
  // Endpoint Delete
  .delete("/:id", ({ params: { id }, user }) => {
    return HabitService.delete(id, user!.id);
  })
  .get("/:id/analytics", async ({ params: { id }, user }) => {
  return HabitService.getAnalytics(id, user!.id);
});