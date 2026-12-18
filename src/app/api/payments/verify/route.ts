import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      paid: false,
      paymentsEnabled: false,
      error:
        "Memo adalah proyek Open Source — seluruh fitur dan template terbuka gratis tanpa pembayaran.",
    },
    { status: 403 }
  );
}
