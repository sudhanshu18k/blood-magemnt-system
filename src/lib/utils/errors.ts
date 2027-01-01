import { NextResponse } from "next/server";
import type { ClinicStatus } from "@/types/domain";

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    message: string,
    options: { statusCode: number; code: string; details?: unknown }
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.details = options.details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required.") {
    super(message, { statusCode: 401, code: "UNAUTHORIZED" });
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action.") {
    super(message, { statusCode: 403, code: "FORBIDDEN" });
  }
}

export class OnboardingRequiredError extends AppError {
  constructor(message = "Clinic onboarding is required before continuing.") {
    super(message, { statusCode: 409, code: "ONBOARDING_REQUIRED" });
  }
}

export class ClinicStatusError extends AppError {
  readonly clinicStatus: ClinicStatus;

  constructor(clinicStatus: ClinicStatus, reason?: string | null) {
    const message =
      clinicStatus === "pending"
        ? "Your clinic account is pending platform activation."
        : clinicStatus === "suspended"
          ? `Your clinic account is currently suspended.${reason ? ` Reason: ${reason}` : ""}`
          : "Your clinic account has been deactivated.";
    super(message, {
      statusCode: 403,
      code: `CLINIC_${clinicStatus.toUpperCase()}`,
      details: { clinicStatus, reason: reason ?? null },
    });
    this.clinicStatus = clinicStatus;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Requested resource was not found.") {
    super(message, { statusCode: 404, code: "NOT_FOUND" });
  }
}

export class ValidationError extends AppError {
  constructor(message = "Invalid input.", details?: unknown) {
    super(message, { statusCode: 400, code: "VALIDATION_ERROR", details });
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource already exists or conflicts with current state.") {
    super(message, { statusCode: 409, code: "CONFLICT" });
  }
}

export class ConfigurationError extends AppError {
  constructor(
    message = "Required server integration credentials are not configured."
  ) {
    super(message, { statusCode: 503, code: "SERVICE_UNAVAILABLE" });
  }
}

export function isFirebaseProvisioningError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const maybeErr = error as { code?: unknown; message?: unknown };
  const code = maybeErr.code;
  const message =
    typeof maybeErr.message === "string" ? maybeErr.message : "";

  if (
    code === 7 ||
    code === 5 ||
    code === "PERMISSION_DENIED" ||
    code === "NOT_FOUND"
  ) {
    if (
      message.includes("Cloud Firestore API") ||
      message.includes("firestore.googleapis.com") ||
      message.includes("NOT_FOUND") ||
      message.includes("database") ||
      message.includes("bucket") ||
      message.includes("PERMISSION_DENIED")
    ) {
      return true;
    }
  }

  return (
    message.includes("Cloud Firestore API has not been used") ||
    message.includes("The database (default) does not exist") ||
    message.includes("The specified bucket does not exist")
  );
}

export function handleApiError(error: unknown, contextRoute?: string) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
      },
      { status: error.statusCode }
    );
  }

  if (isFirebaseProvisioningError(error)) {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || "your-project";
    return NextResponse.json(
      {
        error: {
          code: "FIREBASE_NOT_INITIALIZED",
          message: `Cloud Firestore or Firebase Storage is not enabled yet in Firebase project "${projectId}". Enable Firestore Database and Storage in the Firebase Console, then retry.`,
        },
      },
      { status: 503 }
    );
  }

  console.error("[LabSync API Error]", {
    route: contextRoute ?? "unknown",
    message: error instanceof Error ? error.message : String(error),
  });

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected server error occurred. Please try again.",
      },
    },
    { status: 500 }
  );
}
