import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { onboardClinicForOwner } from "@/lib/services/clinic-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";
import { clinicProfileInputSchema } from "@/lib/validation/clinic";

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser();
    const contentType = request.headers.get("content-type") ?? "";

    let rawPayload: unknown;
    let logoFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawPayload = {
        name: formData.get("name"),
        address: formData.get("address") ?? "",
        contactNumber: formData.get("contactNumber") ?? "",
      };
      const maybeFile = formData.get("logo");
      if (maybeFile instanceof File && maybeFile.size > 0) {
        logoFile = maybeFile;
      }
    } else {
      const body = (await request.json()) as Record<string, unknown>;
      rawPayload = {
        name: body?.name,
        address: body?.address ?? "",
        contactNumber: body?.contactNumber ?? "",
      };
    }

    const parsed = clinicProfileInputSchema.safeParse(rawPayload);
    if (!parsed.success) {
      throw new ValidationError(
        parsed.error.issues[0]?.message ?? "Invalid clinic details.",
        parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        }))
      );
    }

    const clinic = await onboardClinicForOwner({
      userId: user.userId,
      email: user.email,
      fullName: user.fullName,
      input: parsed.data,
      logoFile,
    });

    return NextResponse.json({ clinic }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "POST /api/onboarding");
  }
}
