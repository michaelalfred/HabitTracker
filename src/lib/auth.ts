import { Elysia } from "elysia";
import { jwt } from "@elysiajs/jwt";
import { bearer } from "@elysiajs/bearer";

export const authPlugin = new Elysia()
  .use(bearer())
  .use(
    jwt({
      name: "jwt",
      secret: process.env.JWT_SECRET || "SUPER_SECRET_KEY"
    })
  )
  .derive({ as: 'global' }, async ({ jwt, bearer, set }) => {
    if (!bearer) {
      set.status = 401;
      return { user: null };
    }
    
    const profile = await jwt.verify(bearer);
    if (!profile || !profile.id) {
      set.status = 401;
      return { user: null };
    }

    // DEBUG: Cek apakah id muncul di terminal server
    console.log("Token terverifikasi untuk user ID:", profile.id);

    return { 
      user: {
        id: profile.id as string,
        email: profile.email as string
      } 
    };
  });