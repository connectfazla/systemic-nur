import {
  emailVariables,
  isEmailEvent,
  type PortalEmailState,
} from "../../../../lib/portal-email";
import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  isUuid,
  read,
  readBody,
  respond,
} from "../../../../lib/server/portal";

async function adminClient(request: Request) {
  const client = db();
  const user = await identity(request, client);
  if (!(await isAdmin(client, user)))
    throw new ApiError(403, "Administrator access required.");
  return client;
}

export async function GET(request: Request) {
  try {
    const client = await adminClient(request);
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") || 1);
    const status = params.get("status") || "all";
    if (
      !Number.isSafeInteger(page) ||
      page <= 0 ||
      page > 1000000 ||
      !["all", "failed"].includes(status)
    )
      throw new ApiError(400, "Invalid delivery filter.");
    const pageSize = 100;
    const offset = (page - 1) * pageSize;
    const queue = client
      .from("sn_portal_email_deliveries")
      .select(
        "id,event,recipient,status,attempts,last_error,created_at,available_at,sent_at",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (status === "failed") queue.eq("status", "failed");
    const [templates, deliveries] = await Promise.all([
      read(
        client
          .from("sn_portal_email_templates")
          .select("event,subject,body,enabled")
          .order("event"),
      ),
      read(queue.range(offset, offset + pageSize)),
    ]);
    return respond({
      templates,
      deliveries: deliveries.slice(0, pageSize),
      hasMore: deliveries.length > pageSize,
    } satisfies PortalEmailState);
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const client = await adminClient(request);
    const { event, subject, body, enabled } = await readBody(request);
    if (
      !isEmailEvent(event) ||
      typeof enabled !== "boolean" ||
      typeof subject !== "string" ||
      !subject.trim() ||
      subject.length > 200 ||
      /[\x00-\x1f\x7f]/.test(subject) ||
      typeof body !== "string" ||
      !body.trim() ||
      body.length > 10000
    )
      throw new ApiError(
        400,
        "Enter a sequence, a subject of up to 200 characters and a body of up to 10,000 characters.",
      );
    const allowed = new Set<string>(["portal_url", ...emailVariables[event]]);
    const literal = (subject + "\n" + body).replace(
      /\{\{([a-z_]+)\}\}/g,
      (token: string, name: string) => (allowed.has(name) ? "" : token),
    );
    if (literal.includes("{{") || literal.includes("}}"))
      throw new ApiError(
        400,
        "Use a supported template variable for this sequence.",
      );
    await read(
      client
        .from("sn_portal_email_templates")
        .update({
          subject: subject.trim(),
          body: body.trim(),
          enabled,
        })
        .eq("event", event)
        .select("event")
        .single(),
    );
    return respond({ ok: true });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const client = await adminClient(request);
    const { action, id } = await readBody(request);
    if (action !== "retry" || !isUuid(id))
      throw new ApiError(400, "Invalid retry request.");
    if (!(await read(client.rpc("sn_retry_portal_email", { p_id: id }))))
      throw new ApiError(409, "Only a failed delivery can be retried.");
    return respond({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
