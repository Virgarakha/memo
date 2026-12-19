import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      paid: false,
      paymentsEnabled: false,
      error:
        "Seluruh fitur dan template Memo tersedia gratis tanpa pembayaran.",
    },
    { status: 403 }
  );
}
