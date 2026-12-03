import type { MemberDirectory } from "../../../../lib/portal-types";
import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  read,
  respond,
} from "../../../../lib/server/portal";

export async function GET(request: Request) {
  try {
    const client = db();
    const user = await identity(request, client);
    if (!(await isAdmin(client, user)))
      throw new ApiError(403, "Administrator access required.");
    const params = new URL(request.url).searchParams;
    const filter = params.get("filter") ?? "all";
    const page = Number(params.get("page") ?? "1");
    const query = params.get("query")?.trim() ?? "";
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 2147483647 ||
      !["all", "active", "expiring", "expired", "free", "playbook"].includes(
        filter,
      ) ||
      query.length > 254
    )
      throw new ApiError(400, "Invalid directory search.");
    const rows = await read(
      client.rpc("sn_list_portal_members", {
        p_query: query,
        p_page: page,
        p_filter: filter,
      }),
    );
    const total = rows[0]?.total ?? 0;
    return respond({
      members: rows.map(({ total: _total, ...member }) => member),
      total,
      hasMore: page * 25 < total,
    } satisfies MemberDirectory);
  } catch (error) {
    return failure(error);
  }
}
