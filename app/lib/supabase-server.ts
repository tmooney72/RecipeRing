import { createServerComponentClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import type { Database } from "./supabase";

// Server-side Supabase client (for use in Server Components and API routes)
export const createServerSupabaseClient = () => {
    return createServerComponentClient<Database>({ cookies })
}
