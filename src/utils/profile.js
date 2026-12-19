import { supabase } from "./supabase";

// Retrieve the currently authenticated user
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();

  if (error) throw error;

  return data.user;
}

// Retrieve a profile by user ID
export async function getProfile(userId) {
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) throw error;

  return data;
}

// Retrieve the current user's profile
export async function getMyProfile() {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must sign in first.");
  }

  return getProfile(user.id);
}

// Update the current user's profile
export async function updateMyProfile(updates, expectedUserId) {
  const user = await getCurrentUser();

  if (!user) {
    throw new Error("You must sign in first.");
  }

  if (expectedUserId != null && user.id !== expectedUserId) {
    throw new Error("Your session has changed. Please try again.");
  }

  const allowedFields = [
    "username",
    "display_name",
    "avatar_url",
    "bio",
    "country",
  ];

  const safeUpdates = Object.fromEntries(
    Object.entries(updates).filter(([key]) =>
      allowedFields.includes(key)
    )
  );

  if (Object.keys(safeUpdates).length === 0) {
    throw new Error("No valid profile fields to update.");
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(safeUpdates)
    .eq("id", user.id)
    .select()
    .single();

  if (error) throw error;

  return data;
}