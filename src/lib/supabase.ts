import { PostgrestClient } from "@supabase/postgrest-js";
import type { Database } from "../types/supabase";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// La app solo lee tablas: no usa auth, realtime, storage ni functions. En vez de
// createClient (que trae todos esos módulos) usamos solo el cliente de consultas,
// que es lo que supabase-js usa por dentro para `.from()`. Los headers son los
// mismos que manda supabase-js cuando no hay sesión.
export const supabase = new PostgrestClient<Database>(
  `${supabaseUrl.replace(/\/+$/, "")}/rest/v1`,
  {
    headers: {
      apikey: supabasePublishableKey,
      Authorization: `Bearer ${supabasePublishableKey}`,
    },
  },
);
