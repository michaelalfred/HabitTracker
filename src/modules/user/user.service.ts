import { prisma } from "../../lib/prisma";
import { registerSchema } from "./user.schema";

export const UserService = {
  async register(data: any) {
    const { email, password } = registerSchema.parse(data);
    
    // Hash password pakai Bun native
    const hashedPassword = await Bun.password.hash(password);
    
    return prisma.user.create({
      data: { email, password: hashedPassword },
      select: { id: true, email: true, createdAt: true } // Jangan return password!
    });
  },

  async login(data: any) {
  // Pastikan data.email ada isinya
  const user = await prisma.user.findUnique({
    where: { 
      email: data.email // Jika data.email undefined, prisma akan error seperti tadi
    }
  });

    if (!user) throw new Error("Invalid credentials");

    const isMatch = await Bun.password.verify(data.password, user.password);
    if (!isMatch) throw new Error("Invalid credentials");

    return user;
  }
};