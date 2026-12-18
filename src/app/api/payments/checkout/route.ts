import { NextResponse } from "next/server";

const PAYMENTS_DISABLED_MESSAGE =
  "Fitur pembayaran saat ini dihentikan. Perubahan paket (plan) hanya dapat dilakukan langsung melalui Supabase.";

export async function GET() {
  return NextResponse.json({
    paymentsEnabled: false,
    message: PAYMENTS_DISABLED_MESSAGE,
  });
}

export async function POST() {
  return NextResponse.json(
    {
      paymentsEnabled: false,
      error: PAYMENTS_DISABLED_MESSAGE,
    },
    { status: 403 }
  );
}
