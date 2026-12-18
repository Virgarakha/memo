import { NextResponse, type NextRequest } from "next/server";
import { createClient as createServiceSupabaseClient } from "@supabase/supabase-js";
import {
  settlePaidOrderInDatabase,
  verifyMidtransWebhookSignature,
} from "@/lib/payment-gateway";
import type { Database } from "@/types/database";

interface MidtransWebhookPayload {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  transaction_id?: string;
}

export async function POST(request: NextRequest) {
  try {
    const payload = (await request.json()) as MidtransWebhookPayload;
    const orderId = payload.order_id || "";
    const statusCode = payload.status_code || "";
    const grossAmount = payload.gross_amount || "";
    const signatureKey = payload.signature_key || "";

    if (
      !verifyMidtransWebhookSignature({
        orderId,
        statusCode,
        grossAmount,
        signatureKey,
      })
    ) {
      return NextResponse.json(
        { error: "Invalid Midtrans SHA-512 signature." },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        {
          received: true,
          note: "Set SUPABASE_SERVICE_ROLE_KEY for out-of-band server webhook settlement; client /api/payments/verify polling remains active.",
        },
        { status: 200 }
      );
    }

    const adminSupabase = createServiceSupabaseClient<Database>(
      supabaseUrl,
      serviceRoleKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const { data: order } = await adminSupabase
      .from("payment_orders")
      .select("*")
      .eq("order_code", orderId)
      .maybeSingle();

    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const txStatus = payload.transaction_status || "";
    const fraudOk = !payload.fraud_status || payload.fraud_status === "accept";

    if ((txStatus === "settlement" || txStatus === "capture") && fraudOk) {
      await settlePaidOrderInDatabase(
        adminSupabase,
        order,
        payload.transaction_id || order.gateway_reference
      );
    } else if (
      txStatus === "expire" ||
      txStatus === "cancel" ||
      txStatus === "deny"
    ) {
      await adminSupabase
        .from("payment_orders")
        .update({ status: txStatus === "expire" ? "expired" : "failed" })
        .eq("id", order.id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Midtrans webhook failure.",
      },
      { status: 500 }
    );
  }
}
