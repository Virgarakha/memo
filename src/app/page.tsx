import type { Metadata } from "next";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import MiroLandingNavbar from "@/components/landing/MiroLandingNavbar";
import MiroHeroStage from "@/components/landing/MiroHeroStage";
import MiroUseCaseTabs from "@/components/landing/MiroUseCaseTabs";
import MiroImpactAndCanvasSections from "@/components/landing/MiroImpactAndCanvasSections";
import MiroLandingFooter from "@/components/landing/MiroLandingFooter";
import "./miro-landing.css";

export const metadata: Metadata = {
  title: "AI Innovation Workspace | Memo",
  description:
    "Speed up product development from ideation to launch. Align teams, break tool silos, and ship what customers need in one AI-powered visual platform.",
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

  return (
    <div className="miro-landing-root min-h-screen flex flex-col selection:bg-[#fde050] selection:text-[#191812]">
      <MiroLandingNavbar isLoggedIn={isLoggedIn} />

      <main className="flex-1 flex flex-col">
        <MiroHeroStage isLoggedIn={isLoggedIn} />
        <MiroUseCaseTabs isLoggedIn={isLoggedIn} />
        <MiroImpactAndCanvasSections isLoggedIn={isLoggedIn} />
      </main>

      <MiroLandingFooter />
    </div>
  );
}
