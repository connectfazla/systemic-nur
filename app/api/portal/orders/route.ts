import {
  ApiError,
  db,
  failure,
  identity,
  isAdmin,
  respond,
} from "../../../../lib/server/portal";

export async function GET(request: Request) {
  try {
    const client = db();
    const user = await identity(request, client);
    if (!(await isAdmin(client, user)))
      throw new ApiError(403, "Administrator access required.");
    const params = new URL(request.url).searchParams;
    const page = Number(params.get("page") || "1");
    const filter = params.get("filter") || "all";
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !["all", "review"].includes(filter)
    )
      throw new ApiError(400, "Invalid order filter.");
    const limit = 25;
    const query = client
      .from("sn_portal_orders")
      .select(
        "id,buyer_email,product,amount,currency,status,created_at,paid_at,bank_reference",
      )
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    if (filter === "review") query.eq("status", "review");
    const offset = (page - 1) * limit;
    const { data, error } = await query.range(offset, offset + limit);
    if (error) throw new ApiError(500, "Unable to load orders.");
    return respond({
      orders: data.slice(0, limit),
      hasMore: data.length > limit,
    });
  } catch (error) {
    return failure(error);
  }
}
