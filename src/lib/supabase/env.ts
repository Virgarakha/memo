export function getSupabaseEnv(): {
  url: string;
  publishableKey: string;
  configured: boolean;
} {
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();

  const publishableKey = (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();

  return {
    url,
    publishableKey,
    configured: Boolean(url && publishableKey),
  };
}
