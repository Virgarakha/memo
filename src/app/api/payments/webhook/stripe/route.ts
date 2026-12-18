import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      received: false,
      paymentsEnabled: false,
      error: "Payment webhooks are currently disabled.",
    },
    { status: 403 }
  );
}
