
import { supabase } from "./supabase";
import { normalizeSettings } from "./settings";

const SETTINGS_COLUMNS = `
  board_theme,
  piece_theme,
  sound_enabled,
  show_legal_moves
`;

const FIELD_MAP = Object.freeze({
  boardTheme: "board_theme",
  pieceTheme: "piece_theme",
  soundEnabled: "sound_enabled",
  showLegalMoves: "show_legal_moves",
});

// Require an authenticated user's ID.
function requireUserId(userId) {
  if (
    typeof userId !== "string" ||
    !userId.trim()
  ) {
    throw new Error("A valid user ID is required.");
  }
}

// Convert database values to application settings.
export function fromDatabaseSettings(row) {
  return normalizeSettings({
    boardTheme: row?.board_theme,
    pieceTheme: row?.piece_theme,
    soundEnabled: row?.sound_enabled,
    showLegalMoves: row?.show_legal_moves,
  });
}

// Convert application settings to database values.
export function toDatabaseSettings(settings) {
  const safe = normalizeSettings(settings);

  return {
    board_theme: safe.boardTheme,
    piece_theme: safe.pieceTheme,
    sound_enabled: safe.soundEnabled,
    show_legal_moves: safe.showLegalMoves,
  };
}

// Validate individual settings updates.
export function toDatabasePatch(changes) {
  if (
    !changes ||
    typeof changes !== "object" ||
    Array.isArray(changes)
  ) {
    throw new Error("Invalid settings update.");
  }

  const normalized = normalizeSettings(changes);
  const patch = {};

  for (const [key, value] of Object.entries(changes)) {
    if (!Object.hasOwn(FIELD_MAP, key)) {
      throw new Error(`Unsupported setting: ${key}`);
    }

    if (normalized[key] !== value) {
      throw new Error(`Invalid value for ${key}`);
    }

    patch[FIELD_MAP[key]] = value;
  }

  if (Object.keys(patch).length === 0) {
    throw new Error("No settings to update.");
  }

  return patch;
}

// Load saved account settings.
// Return null when the account has no settings yet.
export async function loadAccountSettings(
  userId,
  client = supabase
) {
  requireUserId(userId);

  const { data, error } = await client
    .from("user_settings")
    .select(SETTINGS_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;

  return data ? fromDatabaseSettings(data) : null;
}

// Initialize settings for a first-time user.
// Never overwrite existing account settings.
export async function initializeAccountSettings(
  userId,
  guestSettings,
  client = supabase
) {
  requireUserId(userId);

  const existing = await loadAccountSettings(
    userId,
    client
  );

  if (existing !== null) {
    return existing;
  }

  const { error } = await client
    .from("user_settings")
    .upsert(
      {
        user_id: userId,
        ...toDatabaseSettings(guestSettings),
      },
      {
        onConflict: "user_id",
        ignoreDuplicates: true,
      }
    );

  if (error) throw error;

  const saved = await loadAccountSettings(
    userId,
    client
  );

  if (saved === null) {
    throw new Error(
      "Unable to initialize account settings."
    );
  }

  return saved;
}

// Save only the settings that actually changed.
export async function saveAccountSettings(
  userId,
  changes,
  client = supabase
) {
  requireUserId(userId);

  const patch = toDatabasePatch(changes);

  const { data, error } = await client
    .from("user_settings")
    .update(patch)
    .eq("user_id", userId)
    .select(SETTINGS_COLUMNS)
    .single();

  if (error) throw error;

  return fromDatabaseSettings(data);
}
