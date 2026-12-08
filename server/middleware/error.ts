import type { NextFunction, Request, RequestHandler, Response } from "express";
import { ZodError } from "zod";
import { MemoryStoreError } from "../../db/memory-store.js";
import type { ApiErrorResponse } from "../../shared/types.js";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
    public details?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

interface PgLikeError {
  code?: string;
  constraint?: string;
}

function isPgLikeError(err: unknown): err is PgLikeError {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof (err as PgLikeError).code === "string"
  );
}

export function notFoundHandler(req: Request, res: Response) {
  const payload: ApiErrorResponse = {
    error: {
      code: "NOT_FOUND",
      message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`,
    },
  };
  res.status(404).json(payload);
}

/**
 * Two-layer error handling middleware:
 * - Layer 1: Error validasi (Zod) & domain bisnis (AppError/MemoryStoreError) dikembalikan jelas ke klien.
 * - Layer 2: Error internal database/server disanitasi total agar kredensial, skema, dan stack trace tidak pernah bocor.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  // Layer 1A: Validasi skema Zod
  if (err instanceof ZodError) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const path = issue.path.join(".") || "_root";
      if (!fieldErrors[path]) fieldErrors[path] = [];
      fieldErrors[path].push(issue.message);
    }

    const payload: ApiErrorResponse = {
      error: {
        code: "VALIDATION_ERROR",
        message: "Data yang dikirim belum valid. Periksa kembali kolom formulir Anda.",
        details: fieldErrors,
      },
    };
    return res.status(400).json(payload);
  }

  // Layer 1B: Error domain terstruktur
  if (err instanceof AppError || err instanceof MemoryStoreError) {
    const payload: ApiErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
        ...(err instanceof AppError && err.details ? { details: err.details } : {}),
      },
    };
    return res.status(err.statusCode).json(payload);
  }

  // Layer 1C: JSON payload rusak dari express.json()
  if (
    err instanceof SyntaxError &&
    "status" in err &&
    (err as { status?: number }).status === 400
  ) {
    const payload: ApiErrorResponse = {
      error: {
        code: "INVALID_JSON",
        message: "Format JSON pada body permintaan tidak valid.",
      },
    };
    return res.status(400).json(payload);
  }

  // Layer 2: Error internal PostgreSQL / server — TIDAK PERNAH membocorkan detail SQL/DB ke klien
  if (isPgLikeError(err)) {
    console.error("[FindIt DB Error]", { code: err.code, constraint: err.constraint });

    if (err.code === "23505") {
      const payload: ApiErrorResponse = {
        error: {
          code: "CONFLICT",
          message: "Data yang sama sudah tercatat sebelumnya.",
        },
      };
      return res.status(409).json(payload);
    }

    if (err.code === "23503") {
      const payload: ApiErrorResponse = {
        error: {
          code: "INVALID_REFERENCE",
          message: "Referensi data terkait (lokasi atau barang) tidak valid.",
        },
      };
      return res.status(400).json(payload);
    }

    if (err.code === "22P02") {
      const payload: ApiErrorResponse = {
        error: {
          code: "INVALID_PARAMETER",
          message: "Format parameter permintaan tidak valid.",
        },
      };
      return res.status(400).json(payload);
    }
  }

  console.error("[FindIt Internal Error]", err instanceof Error ? err.message : err);

  const payload: ApiErrorResponse = {
    error: {
      code: "INTERNAL_ERROR",
      message: "Terjadi kendala internal pada server. Silakan coba beberapa saat lagi.",
    },
  };
  return res.status(500).json(payload);
}
