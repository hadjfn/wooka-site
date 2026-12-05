/**
 * Erreurs métier explicites, à mapper vers des codes HTTP précis dans les
 * route handlers (voir src/app/api/**). Ne jamais laisser fuiter un message
 * d'erreur interne (stack trace, détail SQL...) au client en production.
 */

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

export class InsufficientStockError extends Error {
  constructor(
    message: string,
    public readonly variantId: string,
    public readonly requested: number,
    public readonly available: number,
  ) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export class UnauthorizedError extends Error {
  constructor(message: string = "Authentification requise.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message: string = "Accès refusé.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class StripeSyncRequiredError extends Error {
  constructor(public readonly variantId: string) {
    super(
      `La variante ${variantId} n'a pas encore de Price Stripe associé. Synchronisation requise avant checkout.`,
    );
    this.name = "StripeSyncRequiredError";
  }
}
