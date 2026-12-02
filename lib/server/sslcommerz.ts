import "server-only";
import {
  ApiError,
  isJsonObject,
  publicOrigin,
  read,
  products,
  type PortalDatabase,
} from "./portal";
import type { BillingDetails, OrderSummary } from "../portal-types";

type PaymentOrder = Pick<OrderSummary, "id" | "amount" | "currency">;
type CheckoutOrder = Pick<
  OrderSummary,
  "id" | "amount" | "product" | "buyer_email"
>;

function config() {
  const id = process.env.SSLCOMMERZ_STORE_ID,
    password = process.env.SSLCOMMERZ_STORE_PASSWORD,
    mode = process.env.SSLCOMMERZ_MODE || "sandbox";
  if (!id || !password || !["sandbox", "live"].includes(mode))
    throw new ApiError(503, "Merchant checkout has not been configured.");
  return {
    id,
    password,
    base:
      mode === "live"
        ? "https://securepay.sslcommerz.com"
        : "https://sandbox.sslcommerz.com",
  };
}
async function gateway(url: string, options: RequestInit = {}) {
  const res = await fetch(url, {
    ...options,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok)
    throw new ApiError(502, "The payment gateway is temporarily unavailable.");
  const data: unknown = await res.json();
  if (!isJsonObject(data))
    throw new ApiError(502, "Unexpected payment gateway response.");
  return data;
}
export async function startPayment(
  order: CheckoutOrder,
  customer: BillingDetails,
) {
  const { id, password, base } = config(),
    callback = publicOrigin() + "/api/payments/sslcommerz/";
  const data = await gateway(base + "/gwprocess/v4/api.php", {
    method: "POST",
    body: new URLSearchParams({
      store_id: id,
      store_passwd: password,
      total_amount: String(order.amount),
      currency: "BDT",
      tran_id: order.id,
      success_url: callback + "success",
      fail_url: callback + "fail",
      cancel_url: callback + "cancel",
      ipn_url: callback + "ipn",
      cus_name: customer.name,
      cus_email: order.buyer_email,
      cus_phone: customer.phone,
      cus_add1: customer.address,
      cus_city: customer.city,
      cus_country: customer.country,
      shipping_method: "NO",
      product_name: products[order.product].name,
      product_category: "Education",
      product_profile: "non-physical-goods",
      num_of_item: "1",
      service_name: products[order.product].name,
      product_amount: String(order.amount),
    }),
  });
  if (
    data.status !== "SUCCESS" ||
    typeof data.GatewayPageURL !== "string" ||
    !data.GatewayPageURL
  )
    throw new ApiError(502, "The payment gateway could not start checkout.");
  const url = new URL(data.GatewayPageURL);
  if (
    url.protocol !== "https:" ||
    !(
      url.hostname === "sslcommerz.com" ||
      url.hostname.endsWith(".sslcommerz.com")
    )
  )
    throw new ApiError(502, "Unexpected payment gateway destination.");
  return url.href;
}
export async function verifyPayment(
  client: PortalDatabase,
  order: PaymentOrder,
  valId: string,
) {
  const { id, password, base } = config();
  const data = await gateway(
    base +
      "/validator/api/validationserverAPI.php?" +
      new URLSearchParams({
        val_id: valId,
        store_id: id,
        store_passwd: password,
        format: "json",
      }),
  );
  const amount = Number(data.amount);
  if (
    (data.status !== "VALID" && data.status !== "VALIDATED") ||
    data.tran_id !== order.id ||
    data.val_id !== valId ||
    amount !== Number(order.amount) ||
    data.currency !== order.currency
  )
    throw new ApiError(422, "Payment verification did not match this order.");
  return read(
    client.rpc("sn_settle_order", {
      p_order: order.id,
      p_amount: amount,
      p_currency: data.currency,
      p_validation: valId,
      p_bank: String(data.bank_tran_id || ""),
      p_risky: String(data.risk_level) !== "0",
    }),
  );
}

export async function reconcileOrder(
  client: PortalDatabase,
  order: PaymentOrder,
) {
  const { id, password, base } = config();
  const result = await gateway(
    base +
      "/validator/api/merchantTransIDvalidationAPI.php?" +
      new URLSearchParams({
        tran_id: order.id,
        store_id: id,
        store_passwd: password,
        format: "json",
      }),
  );
  if (result.APIConnect !== "DONE")
    throw new ApiError(502, "The gateway could not check this transaction.");
  const attempts: unknown[] = Array.isArray(result.element)
    ? result.element
    : [result];
  const matches = attempts
    .filter(isJsonObject)
    .filter((attempt) => attempt.tran_id === order.id);
  const paid = matches.find(
    (attempt) =>
      (attempt.status === "VALID" || attempt.status === "VALIDATED") &&
      typeof attempt.val_id === "string" &&
      attempt.val_id,
  );
  if (paid) return verifyPayment(client, order, String(paid.val_id));
  if (
    matches.length &&
    matches.every((attempt) =>
      ["FAILED", "CANCELLED", "EXPIRED"].includes(String(attempt.status)),
    )
  ) {
    await read(
      client
        .from("sn_portal_orders")
        .update({
          status: matches.some((x) => x.status === "FAILED")
            ? "failed"
            : "cancelled",
        })
        .eq("id", order.id)
        .in("status", ["creating", "pending"]),
    );
  }
}
