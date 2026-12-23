import { supabase } from "./supabase";

async function requestGameInvite(body) {
  const { data, error } = await supabase.functions.invoke(
    "game-invite",
    { body }
  );

  if (error) {
    let message = "Unable to process game invitation.";

    if (error.context instanceof Response) {
      const result = await error.context
        .json()
        .catch(() => null);

      if (typeof result?.error === "string") {
        message = result.error;
      }
    }

    throw new Error(message);
  }

  if (
    !data?.gameId ||
    !data?.invitePath ||
    !["white", "black"].includes(data.color)
  ) {
    throw new Error("Invalid game response.");
  }

  return data;
}

// Create a new online game.
export async function createGameInvite(timeControl = "10+0") {
  const game = await requestGameInvite({
    action: "create",
    timeControl,
  });

  return {
    ...game,
    inviteUrl: `${window.location.origin}${game.invitePath}`,
  };
}

// Join an existing online game.
export async function joinGameInvite(gameId) {
  if (!gameId) {
    throw new Error("Game ID is required.");
  }

  return requestGameInvite({
    action: "join",
    gameId,
  });
}