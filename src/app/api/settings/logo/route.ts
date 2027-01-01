import { NextRequest, NextResponse } from "next/server";
import { requireClinicContext } from "@/lib/auth/tenant-context";
import {
  getClinicLogoBytes,
  replaceClinicLogo,
} from "@/lib/services/clinic-service";
import { handleApiError, ValidationError } from "@/lib/utils/errors";

export async function GET() {
  try {
    const ctx = await requireClinicContext({ allowInactiveClinic: true });
    const { bytes, mimeType } = await getClinicLogoBytes(ctx.clinic);

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Cache-Control": "private, no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return handleApiError(error, "GET /api/settings/logo");
  }
}

export async function POST(request: NextRequest) {
  try {
    const ctx = await requireClinicContext();
    const formData = await request.formData();
    const maybeFile = formData.get("logo");

    if (!(maybeFile instanceof File)) {
      throw new ValidationError("Please select a clinic logo image to upload.");
    }

    const clinic = await replaceClinicLogo({
      clinicId: ctx.clinicId,
      actorUserId: ctx.userId,
      file: maybeFile,
    });

    return NextResponse.json({ clinic });
  } catch (error) {
    return handleApiError(error, "POST /api/settings/logo");
  }
}
