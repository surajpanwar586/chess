import { supabase } from "./supabase";

export async function testConnection() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

  try {
    if (!supabase) {
      throw new Error("Supabase client not initialized");
    }

    const response = await fetch(`${url}/auth/v1/settings`, {
      headers: {
        apikey: key,
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    console.log("Supabase connection successful");
  } catch (error) {
    console.error("Supabase connection failed:", error.message);
  }
}