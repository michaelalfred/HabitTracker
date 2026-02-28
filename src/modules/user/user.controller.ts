import { Elysia, t } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { UserService } from "./user.service";

export const userController = new Elysia({ prefix: "/auth" })
  .use(
    jwt({
      name: "authJwt", // Gunakan nama yang spesifik
      secret: process.env.JWT_SECRET || "SUPER_SECRET_KEY"
    })
  )
  .post("/login", async ({ body, authJwt, set }) => { // Gunakan authJwt di sini
      const user = await UserService.login(body);
      const token = await authJwt.sign({ id: user.id, email: user.email });
      return { token };
  })
  .post("/register", async ({ body }) => {
    return UserService.register(body);
  })