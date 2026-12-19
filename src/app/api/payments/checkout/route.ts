import { NextResponse } from "next/server";

const PAYMENTS_DISABLED_MESSAGE =
  "Seluruh fitur dan template Memo tersedia gratis tanpa pembayaran.";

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
