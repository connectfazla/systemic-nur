import {
  MAX_ACCESS_REASON_LENGTH,
  MEMBER_ACCESS_ACTIONS,
} from "../../../../../lib/member-management";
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
} from "../../../../../lib/server/portal";

const expiryTimestamp = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;

type MemberRoute = { params: Promise<{ id: string }> };

async function coach(request: Request, { params }: MemberRoute) {
  const client = db();
  const user = await identity(request, client);
  if (!(await isAdmin(client, user)))
    throw new ApiError(403, "Administrator access required.");
  const { id } = await params;
  if (!isUuid(id)) throw new ApiError(400, "Invalid member ID.");
  return { client, user, id };
}

export async function GET(request: Request, context: MemberRoute) {
  try {
    const { client, id } = await coach(request, context);
    const detail = await read(
      client.rpc("sn_get_portal_member", { p_member: id }),
    );
    if (!detail) throw new ApiError(404, "Member not found.");
    return respond(detail);
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request, context: MemberRoute) {
  try {
    const { client, user, id } = await coach(request, context);
    const body = await readBody(request);
    const action = MEMBER_ACCESS_ACTIONS.find(
      (candidate) => candidate === body.action,
    );
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";
    const { expectedUntil, expectedBook, requestId } = body;
    if (
      !action ||
      !reason ||
      reason.includes("\0") ||
      Array.from(reason).length > MAX_ACCESS_REASON_LENGTH ||
      typeof expectedBook !== "boolean" ||
      !isUuid(requestId) ||
      (expectedUntil !== null &&
        (typeof expectedUntil !== "string" || !expiryTimestamp.test(expectedUntil)))
    ) {
      throw new ApiError(400, "Invalid access change.");
    }

    const { data, error } = await client.rpc("sn_change_member_access", {
      p_actor: user.id,
      p_member: id,
      p_action: action,
      p_reason: reason,
      p_expected_until: expectedUntil,
      p_expected_book: expectedBook,
      p_request: requestId,
    });
    if (error) {
      if (["PT400", "PT403", "PT404", "PT409"].includes(error.code))
        throw new ApiError(Number(error.code.slice(2)), error.message);
      if (["22007", "22008", "22009"].includes(error.code))
        throw new ApiError(400, "Invalid membership expiry.");
      throw new ApiError(500, "The portal could not update member access.");
    }
    return respond(data);
  } catch (error) {
    return failure(error);
  }
}
