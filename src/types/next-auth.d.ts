import "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      name?: string | null;
      email?: string | null;
      image?: string | null;
      employeeDbId: string;
      employeeId: string;
      role: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    employeeDbId?: string;
    employeeId?: string;
    role?: string;
  }
}
