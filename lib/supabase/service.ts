import { createClient } from "@supabase/supabase-js";

/**
 * Service role client — bypasses RLS.
 * Use ONLY in server-side admin/cron contexts where writes are otherwise blocked.
 * Never expose to the browser.
 */
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}
