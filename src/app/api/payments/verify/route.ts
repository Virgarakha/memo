import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  fetchMidtransOrderStatus,
  fetchStripeSessionStatus,
  getGatewayCapabilities,
  settlePaidOrderInDatabase,
} from "@/lib/payment-gateway";

interface VerifyPaymentBody {
  orderId: string;
  simulateSandboxWebhook?: boolean;
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sesi login tidak ditemukan." },
        { status: 401 }
      );
    }

    const body = (await request.json()) as VerifyPaymentBody;
    if (!body.orderId) {
      return NextResponse.json(
        { error: "orderId wajib disertakan." },
        { status: 400 }
      );
    }

    const { data: order, error: fetchErr } = await supabase
      .from("payment_orders")
      .select("*")
      .eq("id", body.orderId)
      .eq("buyer_id", user.id)
      .single();

    if (fetchErr || !order) {
      return NextResponse.json(
        { error: "Invoice pembayaran tidak ditemukan." },
        { status: 404 }
      );
    }

    if (order.status === "paid") {
      return NextResponse.json({
        paid: true,
        order,
        gatewayStatus: "already_paid",
      });
    }

    const caps = getGatewayCapabilities();

    // 1. Live Midtrans Status Verification
    if (order.gateway === "midtrans" && caps.midtransConfigured) {
      const midtransRes = await fetchMidtransOrderStatus(order.order_code);
      if (midtransRes.paid) {
        const settled = await settlePaidOrderInDatabase(
          supabase,
          order,
          midtransRes.transactionId || order.gateway_reference
        );
        return NextResponse.json({
          paid: true,
          order: settled,
          gatewayStatus: midtransRes.rawStatus,
        });
      }
      return NextResponse.json({
        paid: false,
        order,
        gatewayStatus: midtransRes.rawStatus,
      });
    }

    // 2. Live Stripe Checkout Session Verification
    if (
      order.gateway === "stripe" &&
      caps.stripeConfigured &&
      order.gateway_reference
    ) {
      const stripeRes = await fetchStripeSessionStatus(order.gateway_reference);
      if (stripeRes.paid) {
        const settled = await settlePaidOrderInDatabase(
          supabase,
          order,
          order.gateway_reference
        );
        return NextResponse.json({
          paid: true,
          order: settled,
          gatewayStatus: stripeRes.rawStatus,
        });
      }
      return NextResponse.json({
        paid: false,
        order,
        gatewayStatus: stripeRes.rawStatus,
      });
    }

    // 3. Local Sandbox / Dev Webhook Settlement Simulator (only allowed for 'sandbox' orders)
    if (order.gateway === "sandbox" && body.simulateSandboxWebhook) {
      const settled = await settlePaidOrderInDatabase(
        supabase,
        order,
        `SANDBOX-${order.payment_channel}-${Date.now().toString(36).toUpperCase()}`
      );
      return NextResponse.json({
        paid: true,
        order: settled,
        gatewayStatus: "sandbox_settlement",
      });
    }

    return NextResponse.json({
      paid: false,
      order,
      gatewayStatus: order.status,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status pembayaran.",
      },
      { status: 500 }
    );
  }
}
