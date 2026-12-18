import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PLAN_CATALOG } from "@/lib/plans-and-templates";
import {
  buildEmvQrisString,
  buildOrderCode,
  buildVirtualAccountNumber,
  computeCreatorRevenueSplit,
  createMidtransSnapSession,
  createStripeCheckoutSession,
  getGatewayCapabilities,
  type PaymentChannel,
} from "@/lib/payment-gateway";

export async function GET() {
  return NextResponse.json({
    capabilities: getGatewayCapabilities(),
  });
}

interface CheckoutRequestBody {
  orderType: "plan_subscription" | "template_purchase";
  channel: PaymentChannel;
  // Plan fields
  teamId?: string;
  targetPlan?: "starter" | "business";
  billingCycle?: "monthly" | "yearly";
  // Template fields
  templateId?: string;
  returnPath?: string;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sesi login diperlukan untuk memulai pembayaran." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as CheckoutRequestBody;
    const channel: PaymentChannel = body.channel || "QRIS";
    const caps = getGatewayCapabilities();
    const origin = request.nextUrl.origin;
    const safeReturnPath =
      body.returnPath && body.returnPath.startsWith("/")
        ? body.returnPath
        : "/dashboard";

    const { data: buyerProfile } = await supabase
      .from("profiles")
      .select("full_name, email")
      .eq("id", user.id)
      .maybeSingle();

    const customerName =
      buyerProfile?.full_name ||
      user.email?.split("@")[0] ||
      "Memo Collaborator";
    const customerEmail = buyerProfile?.email || user.email || "user@memo.app";

    let grossAmountIdr = 0;
    let platformFeeIdr = 0;
    let creatorNetIdr = 0;
    let creatorId: string | null = null;
    let templateTitle = "";
    let itemName = "";
    let orderCode = "";

    if (body.orderType === "plan_subscription") {
      if (!body.teamId || !body.targetPlan) {
        return NextResponse.json(
          { error: "teamId dan targetPlan wajib diisi." },
          { status: 400 }
        );
      }
      const planDef = PLAN_CATALOG.find((p) => p.id === body.targetPlan);
      if (!planDef || planDef.id === "free") {
        return NextResponse.json(
          { error: "Paket berbayar tidak valid." },
          { status: 400 }
        );
      }
      const cycle = body.billingCycle === "monthly" ? "monthly" : "yearly";
      grossAmountIdr =
        cycle === "yearly"
          ? planDef.yearlyMonthlyPriceIdr * 12
          : planDef.monthlyPriceIdr;
      itemName = `Memo ${planDef.name} Plan (${cycle === "yearly" ? "Tahunan" : "Bulanan"})`;
      orderCode = buildOrderCode("PLAN");
    } else if (body.orderType === "template_purchase") {
      if (!body.templateId) {
        return NextResponse.json(
          { error: "templateId wajib diisi." },
          { status: 400 }
        );
      }
      const { data: tpl, error: tplErr } = await supabase
        .from("marketplace_templates")
        .select("id, title, is_paid, price_idr, creator_id")
        .eq("id", body.templateId)
        .single();

      if (tplErr || !tpl) {
        return NextResponse.json(
          { error: "Template tidak ditemukan di marketplace." },
          { status: 404 }
        );
      }
      if (!tpl.is_paid || tpl.price_idr <= 0) {
        return NextResponse.json(
          { error: "Template ini gratis dan tidak memerlukan pembayaran." },
          { status: 400 }
        );
      }

      grossAmountIdr = tpl.price_idr;
      const split = computeCreatorRevenueSplit(grossAmountIdr);
      platformFeeIdr = split.platformFeeIdr;
      creatorNetIdr = split.creatorNetIdr;
      creatorId = tpl.creator_id;
      templateTitle = tpl.title;
      itemName = `Template: ${tpl.title}`;
      orderCode = buildOrderCode("TPL");
    } else {
      return NextResponse.json(
        { error: "Tipe order tidak dikenal." },
        { status: 400 }
      );
    }

    const useLiveStripe = channel === "STRIPE" && caps.stripeConfigured;
    const useLiveMidtrans = channel !== "STRIPE" && caps.midtransConfigured;
    const gateway: "midtrans" | "stripe" | "sandbox" = useLiveStripe
      ? "stripe"
      : useLiveMidtrans
        ? "midtrans"
        : "sandbox";

    const qrString =
      channel === "QRIS" ? buildEmvQrisString(orderCode, grossAmountIdr) : null;
    const vaNumber =
      channel === "BCA_VA" || channel === "MANDIRI_VA"
        ? buildVirtualAccountNumber(channel, orderCode)
        : null;

    // 1. Insert pending order in public.payment_orders
    const { data: createdOrder, error: insertErr } = await supabase
      .from("payment_orders")
      .insert({
        order_code: orderCode,
        buyer_id: user.id,
        order_type: body.orderType,
        team_id:
          body.orderType === "plan_subscription" ? body.teamId || null : null,
        target_plan:
          body.orderType === "plan_subscription"
            ? body.targetPlan || null
            : null,
        billing_cycle:
          body.orderType === "plan_subscription"
            ? body.billingCycle || "yearly"
            : null,
        template_id:
          body.orderType === "template_purchase"
            ? body.templateId || null
            : null,
        template_title: templateTitle,
        creator_id: creatorId,
        gross_amount_idr: grossAmountIdr,
        platform_fee_idr: platformFeeIdr,
        creator_net_idr: creatorNetIdr,
        gateway,
        payment_channel: channel,
        status: "pending",
        qr_string: qrString,
        va_number: vaNumber,
      })
      .select("*")
      .single();

    if (insertErr || !createdOrder) {
      return NextResponse.json(
        { error: insertErr?.message || "Gagal membuat invoice pembayaran." },
        { status: 500 }
      );
    }

    // 2. Call external Live Gateway if API keys are configured
    let finalOrder = createdOrder;

    if (useLiveStripe) {
      const finishUrl = `${origin}${safeReturnPath}${safeReturnPath.includes("?") ? "&" : "?"}verify_order=${createdOrder.id}`;
      const stripeSession = await createStripeCheckoutSession({
        orderId: createdOrder.id,
        orderCode,
        grossAmountIdr,
        itemName,
        customerEmail,
        successUrl: finishUrl,
        cancelUrl: `${origin}${safeReturnPath}`,
      });

      const { data: patched } = await supabase
        .from("payment_orders")
        .update({
          gateway_reference: stripeSession.sessionId,
          checkout_url: stripeSession.checkoutUrl,
        })
        .eq("id", createdOrder.id)
        .select("*")
        .single();
      if (patched) finalOrder = patched;
    } else if (useLiveMidtrans) {
      const finishUrl = `${origin}${safeReturnPath}${safeReturnPath.includes("?") ? "&" : "?"}verify_order=${createdOrder.id}`;
      const snapSession = await createMidtransSnapSession({
        orderCode,
        grossAmountIdr,
        itemName,
        customerName,
        customerEmail,
        channel,
        finishUrl,
      });

      const { data: patched } = await supabase
        .from("payment_orders")
        .update({
          gateway_reference: snapSession.token,
          checkout_url: snapSession.redirectUrl,
        })
        .eq("id", createdOrder.id)
        .select("*")
        .single();
      if (patched) finalOrder = patched;
    }

    return NextResponse.json({
      order: finalOrder,
      capabilities: caps,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat memproses checkout.",
      },
      { status: 500 }
    );
  }
}
