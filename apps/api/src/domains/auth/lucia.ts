import { Lucia } from "lucia";
import { DrizzlePostgreSQLAdapter } from "@lucia-auth/adapter-drizzle";
import { db, schema } from "../../shared/db/index.js";
import { env } from "../../config/env.js";

const adapter = new DrizzlePostgreSQLAdapter(db, schema.sessions, schema.users);

export const auth = new Lucia(adapter, {
  sessionCookie: {
    name: "session",
    attributes: {
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
    },
  },
  getUserAttributes(attrs) {
    return {
      id: attrs.id,
      email: attrs.email,
      name: attrs.name,
      avatarUrl: attrs.avatarUrl,
    };
  },
});

declare module "lucia" {
  interface Register {
    Lucia: typeof auth;
    DatabaseUserAttributes: {
      id: string;
      email: string;
      name: string;
      avatarUrl: string | null;
    };
  }
}
