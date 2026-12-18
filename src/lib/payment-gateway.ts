import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { PaymentOrder } from "@/types/memo";

export const CREATOR_PLATFORM_FEE_RATE = 0.1; // 10% platform fee, 90% net to creator

export type PaymentChannel =
  | "XENDIT_INVOICE"
  | "QRIS"
  | "BCA_VA"
  | "MANDIRI_VA"
  | "EWALLET"
  | "CARD"
  | "STRIPE";

export interface GatewayCapabilityInfo {
  xenditConfigured: boolean;
  xenditProduction: boolean;
  xenditWebhookTokenConfigured: boolean;
  midtransConfigured: boolean;
  midtransProduction: boolean;
  midtransClientKey: string | null;
  stripeConfigured: boolean;
  serviceRoleWebhookReady: boolean;
}

export function getGatewayCapabilities(): GatewayCapabilityInfo {
  const xenditSecretKey = process.env.XENDIT_SECRET_KEY?.trim() || "";
  const xenditWebhookToken =
    process.env.XENDIT_WEBHOOK_VERIFICATION_TOKEN?.trim() || "";
  const midtransServerKey = process.env.MIDTRANS_SERVER_KEY?.trim() || "";
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY?.trim() || "";
  return {
    xenditConfigured: Boolean(xenditSecretKey),
    xenditProduction:
      Boolean(xenditSecretKey) &&
      !xenditSecretKey.startsWith("xnd_development_"),
    xenditWebhookTokenConfigured: Boolean(xenditWebhookToken),
    midtransConfigured: Boolean(midtransServerKey),
    midtransProduction: process.env.MIDTRANS_IS_PRODUCTION === "true",
    midtransClientKey:
      process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY?.trim() || null,
    stripeConfigured: Boolean(stripeSecretKey),
    serviceRoleWebhookReady: Boolean(
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),
  };
}

export function computeCreatorRevenueSplit(grossAmountIdr: number): {
  platformFeeIdr: number;
  creatorNetIdr: number;
} {
  const cleanGross = Math.max(0, Math.round(grossAmountIdr));
  const platformFeeIdr = Math.round(cleanGross * CREATOR_PLATFORM_FEE_RATE);
  const creatorNetIdr = Math.max(0, cleanGross - platformFeeIdr);
  return { platformFeeIdr, creatorNetIdr };
}

export function buildOrderCode(prefix: "PLAN" | "TPL"): string {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `MEMO-${prefix}-${stamp}-${rand}`;
}

export function buildEmvQrisString(
  orderCode: string,
  amountIdr: number
): string {
  const amt = String(Math.max(0, Math.round(amountIdr)));
  const amtTag = `54${String(amt.length).padStart(2, "0")}${amt}`;
  const refTag = `05${String(orderCode.length).padStart(2, "0")}${orderCode}`;
  const addData = `62${String(refTag.length).padStart(2, "0")}${refTag}`;
  return `00020101021226580016ID.CO.MEMO.WWW0118936009143000088123520458155303360${amtTag}5802ID5924MEMO INNOVATION WORKSPAC6007JAKARTA${addData}6304A1B2`;
}

export function buildVirtualAccountNumber(
  channel: PaymentChannel,
  orderCode: string
): string {
  const hashDigits = Array.from(
    crypto.createHash("sha256").update(orderCode).digest()
  )
    .slice(0, 10)
    .map((b) => String(b % 10))
    .join("");
  const prefix = channel === "MANDIRI_VA" ? "89022" : "88081";
  return `${prefix}${hashDigits}`;
}

/**
 * Calls official Xendit Invoices v2 API (`POST https://api.xendit.co/v2/invoices`)
 * using `XENDIT_SECRET_KEY` (`xnd_development_...` or `xnd_production_...`).
 */
export async function createXenditInvoiceSession(params: {
  orderCode: string;
  grossAmountIdr: number;
  itemName: string;
  category: "PLAN_SUBSCRIPTION" | "MARKETPLACE_TEMPLATE";
  customerName: string;
  customerEmail: string;
  channel: PaymentChannel;
  successUrl: string;
  failureUrl: string;
}): Promise<{
  invoiceId: string;
  invoiceUrl: string;
  vaNumber: string | null;
}> {
  const secretKey = process.env.XENDIT_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("XENDIT_SECRET_KEY belum dikonfigurasi.");
  }

  const preferredMethods: string[] | undefined =
    params.channel === "QRIS"
      ? ["QRIS"]
      : params.channel === "BCA_VA"
        ? ["BCA"]
        : params.channel === "MANDIRI_VA"
          ? ["MANDIRI", "BNI", "BRI", "PERMATA"]
          : params.channel === "EWALLET"
            ? ["OVO", "DANA", "SHOPEEPAY", "LINKAJA"]
            : params.channel === "CARD"
              ? ["CREDIT_CARD"]
              : undefined;

  const authHeader = Buffer.from(`${secretKey}:`).toString("base64");
  const basePayload = {
    external_id: params.orderCode,
    amount: Math.max(1000, Math.round(params.grossAmountIdr)),
    currency: "IDR",
    description: params.itemName,
    invoice_duration: 86400,
    customer: {
      given_names: params.customerName.slice(0, 60) || "Memo Collaborator",
      email: params.customerEmail,
    },
    customer_notification_preference: {
      invoice_created: ["email"],
      invoice_paid: ["email"],
    },
    success_redirect_url: params.successUrl,
    failure_redirect_url: params.failureUrl,
    items: [
      {
        name: params.itemName.slice(0, 80),
        quantity: 1,
        price: Math.max(1000, Math.round(params.grossAmountIdr)),
        category: params.category,
      },
    ],
  };

  interface XenditInvoiceResponse {
    id?: string;
    invoice_url?: string;
    error_code?: string;
    message?: string;
    available_banks?: Array<{
      bank_code?: string;
      bank_account_number?: string;
    }>;
  }

  async function requestInvoice(
    withMethods?: string[]
  ): Promise<{ ok: boolean; status: number; data: XenditInvoiceResponse }> {
    const res = await fetch("https://api.xendit.co/v2/invoices", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify(
        withMethods && withMethods.length > 0
          ? { ...basePayload, payment_methods: withMethods }
          : basePayload
      ),
    });
    const data = (await res.json()) as XenditInvoiceResponse;
    return { ok: res.ok, status: res.status, data };
  }

  let attempt = await requestInvoice(preferredMethods);
  // Fallback without payment_methods filter if a specific channel isn't activated on the merchant's Xendit account yet
  if (
    !attempt.ok &&
    preferredMethods &&
    preferredMethods.length > 0 &&
    attempt.status === 400
  ) {
    attempt = await requestInvoice(undefined);
  }

  if (!attempt.ok || !attempt.data.id || !attempt.data.invoice_url) {
    throw new Error(
      attempt.data.message ||
        `Xendit Invoice API error (${attempt.status}).`
    );
  }

  const matchedVa =
    attempt.data.available_banks?.find((b) =>
      params.channel === "BCA_VA"
        ? b.bank_code === "BCA"
        : params.channel === "MANDIRI_VA"
          ? b.bank_code === "MANDIRI"
          : Boolean(b.bank_account_number)
    )?.bank_account_number || null;

  return {
    invoiceId: attempt.data.id,
    invoiceUrl: attempt.data.invoice_url,
    vaNumber: matchedVa,
  };
}

/**
 * Queries official Xendit Invoices v2 API (`GET https://api.xendit.co/v2/invoices/{invoice_id}`)
 * to verify real-time `PAID` / `SETTLED` / `EXPIRED` status.
 */
export async function fetchXenditInvoiceStatus(
  invoiceId: string | null | undefined,
  orderCode: string
): Promise<{
  paid: boolean;
  expired: boolean;
  rawStatus: string;
  invoiceId: string | null;
}> {
  const secretKey = process.env.XENDIT_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("XENDIT_SECRET_KEY belum dikonfigurasi.");
  }

  const authHeader = Buffer.from(`${secretKey}:`).toString("base64");
  const endpoint = invoiceId
    ? `https://api.xendit.co/v2/invoices/${encodeURIComponent(invoiceId)}`
    : `https://api.xendit.co/v2/invoices?external_id=${encodeURIComponent(orderCode)}`;

  const res = await fetch(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    cache: "no-store",
  });

  interface XenditStatusDoc {
    id?: string;
    status?: string;
  }

  const parsed = (await res.json()) as XenditStatusDoc | XenditStatusDoc[];
  const doc = Array.isArray(parsed) ? parsed[0] : parsed;
  const rawStatus = (doc?.status || "PENDING").toUpperCase();
  const paid = rawStatus === "PAID" || rawStatus === "SETTLED";
  const expired = rawStatus === "EXPIRED";

  return {
    paid,
    expired,
    rawStatus,
    invoiceId: doc?.id || invoiceId || null,
  };
}

/**
 * Verifies official Xendit Webhook `x-callback-token` header using constant-time comparison.
 */
export function verifyXenditWebhookToken(
  callbackTokenHeader: string | null
): boolean {
  const expectedToken =
    process.env.XENDIT_WEBHOOK_VERIFICATION_TOKEN?.trim() || "";
  if (!expectedToken || !callbackTokenHeader) return false;

  const bufExpected = Buffer.from(expectedToken, "utf8");
  const bufIncoming = Buffer.from(callbackTokenHeader.trim(), "utf8");
  if (bufExpected.length !== bufIncoming.length) return false;
  return crypto.timingSafeEqual(bufExpected, bufIncoming);
}

/**
 * Calls real Midtrans Snap v1 API (`MIDTRANS_SERVER_KEY`) to create a hosted/popup payment token & URL.
 */
export async function createMidtransSnapSession(params: {
  orderCode: string;
  grossAmountIdr: number;
  itemName: string;
  customerName: string;
  customerEmail: string;
  channel: PaymentChannel;
  finishUrl: string;
}): Promise<{ token: string; redirectUrl: string }> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_SERVER_KEY tidak dikonfigurasi.");
  }
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const endpoint = isProd
    ? "https://app.midtrans.com/snap/v1/transactions"
    : "https://app.sandbox.midtrans.com/snap/v1/transactions";

  const enabledPayments =
    params.channel === "QRIS"
      ? ["other_qris", "gopay", "shopeepay"]
      : params.channel === "BCA_VA"
        ? ["bca_va"]
        : params.channel === "MANDIRI_VA"
          ? ["echannel", "bni_va", "bri_va"]
          : ["credit_card", "other_qris", "bca_va", "echannel"];

  const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: params.orderCode,
        gross_amount: Math.round(params.grossAmountIdr),
      },
      item_details: [
        {
          id: params.orderCode,
          price: Math.round(params.grossAmountIdr),
          quantity: 1,
          name: params.itemName.slice(0, 48),
        },
      ],
      customer_details: {
        first_name: params.customerName.slice(0, 40) || "Memo User",
        email: params.customerEmail,
      },
      enabled_payments: enabledPayments,
      callbacks: {
        finish: params.finishUrl,
      },
    }),
  });

  const data = (await res.json()) as {
    token?: string;
    redirect_url?: string;
    error_messages?: string[];
  };

  if (!res.ok || !data.token || !data.redirect_url) {
    throw new Error(
      data.error_messages?.join(", ") ||
        `Midtrans Snap error (${res.status}).`
    );
  }

  return {
    token: data.token,
    redirectUrl: data.redirect_url,
  };
}

/**
 * Queries real Midtrans Core v2 Status API to check whether an order has settled.
 */
export async function fetchMidtransOrderStatus(orderCode: string): Promise<{
  paid: boolean;
  rawStatus: string;
  transactionId: string | null;
}> {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("MIDTRANS_SERVER_KEY tidak dikonfigurasi.");
  }
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";
  const endpoint = isProd
    ? `https://api.midtrans.com/v2/${encodeURIComponent(orderCode)}/status`
    : `https://api.sandbox.midtrans.com/v2/${encodeURIComponent(orderCode)}/status`;

  const authHeader = Buffer.from(`${serverKey}:`).toString("base64");
  const res = await fetch(endpoint, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    cache: "no-store",
  });

  const data = (await res.json()) as {
    transaction_status?: string;
    fraud_status?: string;
    transaction_id?: string;
  };

  const txStatus = data.transaction_status || "pending";
  const fraudOk = !data.fraud_status || data.fraud_status === "accept";
  const paid =
    (txStatus === "settlement" || txStatus === "capture") && fraudOk;

  return {
    paid,
    rawStatus: txStatus,
    transactionId: data.transaction_id || null,
  };
}

/**
 * Verifies official Midtrans HTTP Webhook SHA-512 signature:
 * SHA512(order_id + status_code + gross_amount + MIDTRANS_SERVER_KEY)
 */
export function verifyMidtransWebhookSignature(params: {
  orderId: string;
  statusCode: string;
  grossAmount: string;
  signatureKey: string;
}): boolean {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey || !params.signatureKey) return false;
  const expected = crypto
    .createHash("sha512")
    .update(
      `${params.orderId}${params.statusCode}${params.grossAmount}${serverKey}`
    )
    .digest("hex");

  const bufA = Buffer.from(expected, "utf8");
  const bufB = Buffer.from(params.signatureKey.toLowerCase(), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Calls real Stripe Checkout Sessions API (`STRIPE_SECRET_KEY`).
 */
export async function createStripeCheckoutSession(params: {
  orderId: string;
  orderCode: string;
  grossAmountIdr: number;
  itemName: string;
  customerEmail: string;
  successUrl: string;
  cancelUrl: string;
}): Promise<{ sessionId: string; checkoutUrl: string }> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY tidak dikonfigurasi.");
  }

  // Stripe IDR uses minor units (amount * 100)
  const unitAmount = Math.round(params.grossAmountIdr * 100);
  const body = new URLSearchParams();
  body.set("mode", "payment");
  body.set("customer_email", params.customerEmail);
  body.set("success_url", params.successUrl);
  body.set("cancel_url", params.cancelUrl);
  body.set("client_reference_id", params.orderCode);
  body.set("metadata[order_id]", params.orderId);
  body.set("metadata[order_code]", params.orderCode);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "idr");
  body.set("line_items[0][price_data][unit_amount]", String(unitAmount));
  body.set(
    "line_items[0][price_data][product_data][name]",
    params.itemName.slice(0, 80)
  );

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const data = (await res.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!res.ok || !data.id || !data.url) {
    throw new Error(
      data.error?.message || `Stripe Checkout error (${res.status}).`
    );
  }

  return {
    sessionId: data.id,
    checkoutUrl: data.url,
  };
}

/**
 * Checks real Stripe Checkout Session payment status.
 */
export async function fetchStripeSessionStatus(sessionId: string): Promise<{
  paid: boolean;
  rawStatus: string;
}> {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY tidak dikonfigurasi.");
  }

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${secretKey}`,
      },
      cache: "no-store",
    }
  );

  const data = (await res.json()) as {
    payment_status?: string;
    status?: string;
  };

  return {
    paid: data.payment_status === "paid",
    rawStatus: data.payment_status || data.status || "open",
  };
}

/**
 * Verifies official Stripe `Stripe-Signature` (`t=...,v1=...`) HMAC-SHA256 header.
 */
export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signatureHeader) return false;

  const parts = signatureHeader.split(",");
  let timestamp = "";
  const v1Sigs: string[] = [];

  for (const part of parts) {
    const [k, v] = part.trim().split("=");
    if (k === "t" && v) timestamp = v;
    if (k === "v1" && v) v1Sigs.push(v);
  }

  if (!timestamp || v1Sigs.length === 0) return false;

  const ageSec = Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp));
  if (!Number.isFinite(ageSec) || ageSec > 300) return false;

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  return v1Sigs.some((sig) => {
    const sigBuf = Buffer.from(sig, "utf8");
    return (
      sigBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(sigBuf, expectedBuf)
    );
  });
}

/**
 * Idempotently settles a paid `payment_orders` row:
 * - Updates order status -> `paid`
 * - Unlocks Workspace Subscription Plan (`teams.plan` + `plan_subscriptions`) OR
 * - Unlocks Paid Template (`template_purchases`) + sends sale notification to Creator!
 */
export async function settlePaidOrderInDatabase(
  supabase: SupabaseClient<Database>,
  order: PaymentOrder,
  gatewayRef?: string | null
): Promise<PaymentOrder> {
  const nowIso = new Date().toISOString();

  const { data: updatedOrder, error: orderUpdateErr } = await supabase
    .from("payment_orders")
    .update({
      status: "paid",
      paid_at: order.paid_at || nowIso,
      ...(gatewayRef ? { gateway_reference: gatewayRef } : {}),
    })
    .eq("id", order.id)
    .select("*")
    .single();

  if (orderUpdateErr || !updatedOrder) {
    throw new Error(
      orderUpdateErr?.message || "Gagal memperbarui status pembayaran."
    );
  }

  // Only execute downstream entitlements once (when transitioning from non-paid to paid)
  if (order.status !== "paid") {
    if (
      order.order_type === "plan_subscription" &&
      order.team_id &&
      order.target_plan
    ) {
      await supabase
        .from("teams")
        .update({ plan: order.target_plan })
        .eq("id", order.team_id);

      await supabase.from("plan_subscriptions").insert({
        team_id: order.team_id,
        activated_by: order.buyer_id,
        plan: order.target_plan,
        billing_cycle: order.billing_cycle || "yearly",
        amount_idr: order.gross_amount_idr,
        payment_method: `${order.gateway.toUpperCase()}:${order.payment_channel}`,
      });
    } else if (order.order_type === "template_purchase" && order.template_id) {
      await supabase.from("template_purchases").upsert(
        {
          template_id: order.template_id,
          buyer_id: order.buyer_id,
          amount_idr: order.gross_amount_idr,
          payment_method: `${order.gateway.toUpperCase()}:${order.payment_channel}`,
        },
        { onConflict: "template_id,buyer_id" }
      );

      // Notify template creator of real sale & net revenue share!
      if (order.creator_id && order.creator_id !== order.buyer_id) {
        const netFmt = new Intl.NumberFormat("id-ID", {
          style: "currency",
          currency: "IDR",
          maximumFractionDigits: 0,
        }).format(order.creator_net_idr);

        await supabase.from("notifications").insert({
          recipient_id: order.creator_id,
          actor_id: order.buyer_id,
          actor_name: "Memo Marketplace",
          kind: "system",
          title: `🎉 Template "${order.template_title || "Premium"}" terjual!`,
          body: `Penjualan lunas via ${order.payment_channel} (${order.order_code}). Saldo Kreator bertambah +${netFmt} (90% revenue share).`,
          link_url: "/dashboard",
        });
      }
    }
  }

  return updatedOrder;
}
