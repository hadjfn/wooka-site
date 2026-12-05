import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import {
  ConflictError,
  ForbiddenError,
  InsufficientStockError,
  NotFoundError,
  StripeSyncRequiredError,
  UnauthorizedError,
  ValidationError,
} from "@/server/errors";

/**
 * Traduit une erreur métier en réponse HTTP, sans jamais exposer de détail
 * d'erreur interne (stack trace, message SQL...) au client en dehors des
 * erreurs métier explicitement définies ci-dessous.
 */
export function toErrorResponse(error: unknown): NextResponse {
  if (error instanceof NotFoundError) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }
  if (error instanceof ValidationError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  if (error instanceof UnauthorizedError) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }
  if (error instanceof ForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof ConflictError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof InsufficientStockError) {
    return NextResponse.json(
      {
        error: error.message,
        variantId: error.variantId,
        requested: error.requested,
        available: error.available,
      },
      { status: 409 },
    );
  }
  if (error instanceof StripeSyncRequiredError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }

  logger.error("Erreur interne non gérée.", {
    message: error instanceof Error ? error.message : String(error),
  });
  return NextResponse.json({ error: "Erreur interne du serveur." }, { status: 500 });
}
