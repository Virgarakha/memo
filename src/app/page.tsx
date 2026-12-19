import type { Metadata } from "next";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import MemoLandingPage from "@/components/landing/MemoLandingPage";

export const metadata: Metadata = {
  title: "Memo — Open-Source Visual Workspace for Teams & AI Agents",
  description:
    "Infinite multiplayer whiteboard, diagrams, tables, keynote presentations, and a native MCP server for coding agents. Free and open source.",
};

export default async function LandingPage() {
  const { configured } = getSupabaseEnv();
  let isLoggedIn = false;

  if (configured) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getClaims();
      isLoggedIn = Boolean(data?.claims?.sub);
    } catch {
      isLoggedIn = false;
    }
  }

  return <MemoLandingPage isLoggedIn={isLoggedIn} />;
}
