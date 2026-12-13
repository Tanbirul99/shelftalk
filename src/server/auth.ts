import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/server/db";
import { demoSignIn } from "@/server/demo-sign-in";

export const auth = betterAuth({
  appName: "ShelfTalk",
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    autoSignIn: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh once a day
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
  },
  // nextCookies must be the last plugin: it lets server actions set auth cookies.
  plugins: [demoSignIn(), nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
