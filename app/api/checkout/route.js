import { randomBytes } from "node:crypto";
import {
  db,
  identity,
  products,
  ApiError,
  respond,
  failure,
  read,
} from "../../../lib/server/portal";
import { startPayment } from "../../../lib/server/sslcommerz";
export async function POST(req) {
  try {
    const client = db(),
      user = await identity(req, client),
      data = await req.json();
    if (
      !Object.hasOwn(products, data.product) ||
      data.consent !== true ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(data.requestKey)
    )
      throw new ApiError(400, "Invalid checkout request.");
    for (const k of ["name", "phone", "address", "city", "country"])
      if (typeof data[k] !== "string" || !data[k].trim() || data[k].length > 50)
        throw new ApiError(400, "Complete the billing details.");
    await read(client.rpc("sn_claim_legacy_access", { p_user: user.id }));
    if (
      data.product === "playbook" &&
      (
        await read(
          client
            .from("sn_portal_access")
            .select("owns_playbook")
            .eq("user_id", user.id)
            .maybeSingle(),
        )
      )?.owns_playbook
    )
      throw new ApiError(409, "Your account already owns this Playbook.");
    const order = {
      id: randomBytes(14).toString("hex"),
      user_id: user.id,
      buyer_email: user.email,
      product: data.product,
      amount: products[data.product].amount,
      locale: data.locale === "en" ? "en" : "bn",
      request_key: data.requestKey,
      currency: "BDT",
    };
    const existing = await read(client.rpc("sn_begin_checkout", {
      p_order: order.id, p_user: user.id, p_email: user.email,
      p_product: order.product, p_amount: order.amount, p_locale: order.locale,
      p_request: order.request_key,
    }).single());
    if (existing.id !== order.id) {
      if (existing.product !== order.product)
        throw new ApiError(409, "This checkout belongs to another product.");
      if (existing.status === "paid") return respond({ paid: true });
      if (existing.status === "pending" && existing.gateway_url)
        return respond({ url: existing.gateway_url });
      throw new ApiError(409, "This attempt is already recorded. Check your orders before starting again.");
    }
    try {
      const url = await startPayment(order, data);
      await read(
        client
          .from("sn_portal_orders")
          .update({ status: "pending", gateway_url: url })
          .eq("id", order.id)
          .eq("status", "creating").select("id").single(),
      );
      return respond({ url });
    } catch (err) {
      await client
        .from("sn_portal_orders")
        .update({ status: "failed" })
        .eq("id", order.id)
        .eq("status", "creating");
      throw err;
    }
  } catch (err) {
    return failure(err);
  }
}
