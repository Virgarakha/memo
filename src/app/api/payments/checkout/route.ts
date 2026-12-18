import { NextResponse } from "next/server";

const PAYMENTS_DISABLED_MESSAGE =
  "Memo adalah proyek Open Source — seluruh fitur dan template terbuka gratis tanpa pembayaran.";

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
