import { rememberInviteReturn, clearInviteReturn } from "./inviteReturn";
import { supabase } from "./supabase";

export async function signInWithGoogle() {
  rememberInviteReturn();
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/`,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) throw error;
    return data;
  } catch (error) {
    clearInviteReturn();
    throw error;
  }
}

export async function signOut() {
  clearInviteReturn();
  const { error } = await supabase.auth.signOut();

  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;

  return data.session;
}