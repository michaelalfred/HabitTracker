import { Elysia } from "elysia";
import { userController } from "./modules/user/user.controller";
import { habitController } from "./modules/habit/habit.controller";
import { authPlugin } from "./lib/auth";

const app = new Elysia()
  .get("/", () => "API Running")
  .use(userController) // Auth (Login/Register)
  .group("/api", (app) => 
    app.use(habitController) // Habit sudah bawa authPlugin di dalamnya
  )
  .listen(3000);

console.log(`🚀 Server running at ${app.server?.hostname}:${app.server?.port}`);

