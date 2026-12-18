import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      paid: false,
      paymentsEnabled: false,
      error:
        "Fitur pembayaran saat ini dihentikan. Perubahan paket (plan) hanya dapat dilakukan langsung melalui Supabase.",
    },
    { status: 403 }
  );
}
