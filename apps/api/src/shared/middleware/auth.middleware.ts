import type { FastifyRequest, FastifyReply } from "fastify";
import { auth } from "../../domains/auth/lucia.js";
import { AppError } from "../errors/index.js";

export async function requireAuth(
  request: FastifyRequest,
  _reply: FastifyReply
): Promise<void> {
  const sessionId = request.cookies["session"] ?? null;

  if (!sessionId) {
    throw AppError.unauthorized("No session cookie provided");
  }

  const { session, user } = await auth.validateSession(sessionId);

  if (!session) {
    throw AppError.unauthorized("Invalid or expired session");
  }

  // Attach to request for downstream handlers
  request.user = user;
  request.session = session;
}

// Extend FastifyRequest types
import type { User, Session } from "lucia";

declare module "fastify" {
  interface FastifyRequest {
    user: User;
    session: Session;
  }
}
