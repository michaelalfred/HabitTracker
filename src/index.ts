import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { userController } from "./modules/user/user.controller";
import { habitController } from "./modules/habit/habit.controller";
import { authPlugin } from "./lib/auth";

const app = new Elysia()
  .use(cors({
    origin: 'http://localhost:5173', // Izinkan akses khusus dari dev server React
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'PUT'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }))
  .get("/", () => "API Running")
  .use(userController) // Auth (Login/Register)
  .group("/api", (app) => 
    app.use(habitController) // Habit sudah bawa authPlugin di dalamnya
  )
  .listen(3000);

console.log(`🚀 Server running at ${app.server?.hostname}:${app.server?.port}`);

