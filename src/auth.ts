import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { consumeLoginProof } from "@/lib/crew-login";
import { prisma } from "@/lib/prisma";
import { twilioConfigured } from "@/lib/twilio";

const googleOn =
  process.env.AUTH_GOOGLE_ENABLED === "true" &&
  Boolean(process.env.GOOGLE_CLIENT_ID) &&
  Boolean(process.env.GOOGLE_CLIENT_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt" },
  pages: { signIn: "/staff" },
  providers: [
    Credentials({
      credentials: {
        employeeId: { label: "Employee ID" },
        password: { label: "Password" },
        proof: { label: "Proof" },
      },
      authorize: async (credentials) => {
        const raw = String(credentials?.employeeId ?? "").trim();
        const password = String(credentials?.password ?? "");
        if (!raw || !password) return null;
        const employee = await prisma.employee.findFirst({
          where: {
            active: true,
            OR: [{ employeeId: raw.toUpperCase() }, { email: raw.toLowerCase() }],
          },
        });
        if (!employee) return null;
        const matches = await bcrypt.compare(password, employee.passwordHash);
        if (!matches) return null;
        if (twilioConfigured()) {
          if (employee.phone) {
            const allowed = await consumeLoginProof(employee.id, String(credentials?.proof ?? ""));
            if (!allowed) return null;
          } else if (employee.role !== "MANAGER") {
            return null;
          }
        }
        return {
          id: employee.id,
          email: employee.email,
          name: employee.name,
          employeeId: employee.employeeId,
          role: employee.role,
        };
      },
    }),
    ...(googleOn
      ? [Google({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! })]
      : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      const email = profile?.email?.toLowerCase();
      if (!email) return false;
      const employee = await prisma.employee.findUnique({ where: { email } });
      return Boolean(employee?.active);
    },
    async jwt({ token, user, account, profile }) {
      if (user && account?.provider === "credentials") {
        const crew = user as { id: string; employeeId?: string; role?: string };
        token.employeeDbId = crew.id;
        token.employeeId = crew.employeeId;
        token.role = crew.role;
      }
      if (account?.provider === "google" && profile?.email) {
        const employee = await prisma.employee.findUnique({ where: { email: profile.email.toLowerCase() } });
        if (employee?.active) {
          token.employeeDbId = employee.id;
          token.employeeId = employee.employeeId;
          token.role = employee.role;
          token.name = employee.name;
        }
      }
      if (user && token.employeeDbId) {
        const employee = await prisma.employee.findUnique({
          where: { id: String(token.employeeDbId) },
          select: { sessionVersion: true },
        });
        token.sessionVersion = employee?.sessionVersion ?? 0;
        return token;
      }
      if (!token.employeeDbId) return token;
      const employee = await prisma.employee.findUnique({
        where: { id: String(token.employeeDbId) },
        select: { sessionVersion: true, active: true },
      });
      const version = Number(token.sessionVersion ?? 0);
      if (!employee?.active || employee.sessionVersion !== version) return null;
      return token;
    },
    async session({ session, token }) {
      session.user.employeeDbId = String(token.employeeDbId ?? "");
      session.user.employeeId = String(token.employeeId ?? "");
      session.user.role = String(token.role ?? "");
      return session;
    },
  },
});
