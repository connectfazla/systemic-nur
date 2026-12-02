import {
  db,
  read,
  publicOrigin,
  respond,
  failure,
  ApiError,
} from "../../../../../lib/server/portal";
import {
  verifyPayment,
  reconcileOrder,
} from "../../../../../lib/server/sslcommerz";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ event: string }> },
) {
  try {
    const { event } = await params;
    if (!["success", "ipn", "cancel", "fail"].includes(event))
      throw new ApiError(404, "Unknown payment callback.");
    const f = await req.formData(),
      id = String(f.get("tran_id") || "");
    if (!/^[0-9a-f]{28}$/.test(id)) throw new ApiError(400, "Unknown order.");
    const client = db(),
      order = await read(
        client
          .from("sn_portal_orders")
          .select("id,locale,amount,currency,status")
          .eq("id", id)
          .maybeSingle(),
      );
    if (!order) throw new ApiError(404, "Unknown order.");
    const val = String(f.get("val_id") || "");
    const reportedStatus = String(f.get("status") || "").toUpperCase();
    const verifyReference =
      event === "success" ||
      (event === "ipn" &&
        val &&
        ["", "VALID", "VALIDATED"].includes(reportedStatus));
    if (verifyReference) {
      if (!val || val.length > 60)
        throw new ApiError(422, "Missing payment validation reference.");
      await verifyPayment(client, order, val);
    } else if (order.status !== "paid") {
      await reconcileOrder(client, order);
    }
    // An unverified browser cancellation cannot revoke access or overwrite a paid order.
    if (event === "ipn") return respond({ received: true });
    const path = (order.locale === "en" ? "/en" : "") + "/members/account";
    return Response.redirect(
      publicOrigin() + path + "?order=" + id + "&return=" + event,
      303,
    );
  } catch (err) {
    return failure(err);
  }
}
