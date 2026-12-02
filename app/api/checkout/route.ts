import { randomBytes } from "node:crypto";
import {
  db,
  identity,
  products,
  ApiError,
  respond,
  failure,
  read,
  readBody,
} from "../../../lib/server/portal";
import type { Locale } from "../../../lib/language";
import type { OrderRow } from "../../../lib/server/database";
import { startPayment } from "../../../lib/server/sslcommerz";
function billingField(value: unknown) {
  if (typeof value !== "string" || !value.trim() || value.length > 50)
    throw new ApiError(400, "Complete the billing details.");
  return value;
}

export async function POST(req: Request) {
  try {
    const client = db(),
      user = await identity(req, client),
      data = await readBody(req);
    const { product, requestKey } = data;
    if (
      (product !== "playbook" && product !== "membership") ||
      data.consent !== true ||
      typeof requestKey !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(requestKey)
    )
      throw new ApiError(400, "Invalid checkout request.");
    const billing = {
      name: billingField(data.name),
      phone: billingField(data.phone),
      address: billingField(data.address),
      city: billingField(data.city),
      country: billingField(data.country),
    };
    await read(client.rpc("sn_claim_legacy_access", { p_user: user.id }));
    if (
      product === "playbook" &&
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
    const locale: Locale = data.locale === "en" ? "en" : "bn";
    const order = {
      id: randomBytes(14).toString("hex"),
      user_id: user.id,
      buyer_email: user.email,
      product,
      amount: products[product].amount,
      locale,
      request_key: requestKey,
      currency: "BDT",
    } satisfies Pick<
      OrderRow,
      | "id"
      | "user_id"
      | "buyer_email"
      | "product"
      | "amount"
      | "locale"
      | "request_key"
      | "currency"
    >;
    const existing = await read(
      client
        .rpc("sn_begin_checkout", {
          p_order: order.id,
          p_user: user.id,
          p_email: user.email,
          p_product: order.product,
          p_amount: order.amount,
          p_locale: order.locale,
          p_request: order.request_key,
        })
        .single<OrderRow>(),
    );
    if (existing.id !== order.id) {
      if (existing.product !== order.product)
        throw new ApiError(409, "This checkout belongs to another product.");
      if (existing.status === "paid") return respond({ paid: true });
      if (existing.status === "pending" && existing.gateway_url)
        return respond({ url: existing.gateway_url });
      throw new ApiError(
        409,
        "This attempt is already recorded. Check your orders before starting again.",
      );
    }
    try {
      const url = await startPayment(order, billing);
      await read(
        client
          .from("sn_portal_orders")
          .update({ status: "pending", gateway_url: url })
          .eq("id", order.id)
          .eq("status", "creating")
          .select("id")
          .single(),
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
