import { createHash, timingSafeEqual } from "node:crypto";
import { dispatchPortalEmail } from "../../../../../lib/server/portal-email";
import {
  ApiError,
  db,
  failure,
  respond,
} from "../../../../../lib/server/portal";

export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const secret = process.env.PORTAL_EMAIL_CRON_SECRET;
    if (!secret) throw new ApiError(503, "Email scheduling is not configured.");
    const digest = (value: string) =>
      createHash("sha256").update(value).digest();
    if (
      !timingSafeEqual(
        digest(request.headers.get("authorization") ?? ""),
        digest("Bearer " + secret),
      )
    )
      throw new ApiError(401, "Invalid scheduler credentials.");
    return respond(await dispatchPortalEmail(db()));
  } catch (error) {
    return failure(error);
  }
}
