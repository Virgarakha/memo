import { NextResponse, type NextRequest } from "next/server";
import { createClient as createServiceSupabaseClient } from "@supabase/supabase-js";
import {
  settlePaidOrderInDatabase,
  verifyStripeWebhookSignature,
} from "@/lib/payment-gateway";
import type { Database } from "@/types/database";

interface StripeWebhookEvent {
  type?: string;
  data?: {
    object?: {
      id?: string;
      payment_status?: string;
      client_reference_id?: string;
      metadata?: {
        order_id?: string;
        order_code?: string;
      };
    };
  };
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signatureHeader = request.headers.get("stripe-signature");

    if (!verifyStripeWebhookSignature(rawBody, signatureHeader)) {
      return NextResponse.json(
        { error: "Invalid Stripe-Signature HMAC-SHA256." },
        { status: 401 }
      );
    }

    const event = JSON.parse(rawBody) as StripeWebhookEvent;
    if (event.type !== "checkout.session.completed") {
      return NextResponse.json({ received: true });
    }

    const sessionObj = event.data?.object;
    if (!sessionObj || sessionObj.payment_status !== "paid") {
      return NextResponse.json({ received: true });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ received: true });
    }

    const adminSupabase = createServiceSupabaseClient<Database>(
      supabaseUrl,
      serviceRoleKey,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const orderId = sessionObj.metadata?.order_id;
    const orderCode =
      sessionObj.metadata?.order_code || sessionObj.client_reference_id;

    const query = adminSupabase.from("payment_orders").select("*");
    const { data: order } = orderId
      ? await query.eq("id", orderId).maybeSingle()
      : await query.eq("order_code", orderCode || "").maybeSingle();

    if (order) {
      await settlePaidOrderInDatabase(
        adminSupabase,
        order,
        sessionObj.id || order.gateway_reference
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Stripe webhook failure.",
      },
      { status: 500 }
    );
  }
}
