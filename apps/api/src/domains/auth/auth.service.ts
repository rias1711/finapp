import { hash, verify } from "@node-rs/argon2";
import { eq } from "drizzle-orm";
import { auth } from "./lucia.js";
import { db, schema } from "../../shared/db/index.js";
import { AppError } from "../../shared/errors/index.js";
import type { RegisterInput, LoginInput } from "@finapp/shared";

export class AuthService {
  async register(input: RegisterInput) {
    // Check existing email
    const existing = await db.query.users.findFirst({
      where: eq(schema.users.email, input.email.toLowerCase()),
    });

    if (existing) {
      throw AppError.conflict("Email already registered");
    }

    const hashedPassword = await hash(input.password, {
      memoryCost: 19456,
      timeCost: 2,
      outputLen: 32,
      parallelism: 1,
    });

    const [user] = await db
      .insert(schema.users)
      .values({
        email: input.email.toLowerCase(),
        hashedPassword,
        name: input.name,
      })
      .returning({
        id: schema.users.id,
        email: schema.users.email,
        name: schema.users.name,
        avatarUrl: schema.users.avatarUrl,
        createdAt: schema.users.createdAt,
      });

    if (!user) throw AppError.internal("Failed to create user");

    // Create default cash account
    await db.insert(schema.accounts).values({
      userId: user.id,
      name: "Tiền mặt",
      type: "cash",
      currency: "VND",
      balance: "0",
      isDefault: true,
    });

    const session = await auth.createSession(user.id, {});
    const sessionCookie = auth.createSessionCookie(session.id);

    return { user, sessionCookie };
  }

  async login(input: LoginInput) {
    const user = await db.query.users.findFirst({
      where: eq(schema.users.email, input.email.toLowerCase()),
    });

    if (!user) {
      throw AppError.unauthorized("Invalid email or password");
    }

    const validPassword = await verify(user.hashedPassword, input.password);
    if (!validPassword) {
      throw AppError.unauthorized("Invalid email or password");
    }

    const session = await auth.createSession(user.id, {});
    const sessionCookie = auth.createSessionCookie(session.id);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
      },
      sessionCookie,
    };
  }

  async logout(sessionId: string) {
    await auth.invalidateSession(sessionId);
    return auth.createBlankSessionCookie();
  }
}

export const authService = new AuthService();
