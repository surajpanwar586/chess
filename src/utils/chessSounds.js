const sounds = {
  move: "/sounds/modern/move.wav",
  opponentMove: "/sounds/modern/opponent-move.wav",
  capture: "/sounds/modern/capture.wav",
  castle: "/sounds/modern/castle.wav",
  check: "/sounds/modern/check.ogg",
  checkmate: "/sounds/modern/checkmate.ogg",
  promotion: "/sounds/modern/promotion.ogg",
  illegal: "/sounds/modern/illegal.ogg",
  gameStart: "/sounds/modern/game-start.ogg",
  gameOver: "/sounds/modern/checkmate.ogg",
  victory: "/sounds/modern/victory.ogg",
  defeat: "/sounds/modern/defeat.ogg",
  draw: "/sounds/modern/draw.ogg",
  lowTime: "/sounds/modern/low-time.ogg",
  timeout: "/sounds/modern/timeout.ogg",
  puzzleCorrect: "/sounds/modern/puzzle-correct.ogg",
  puzzleIncorrect: "/sounds/modern/puzzle-incorrect.ogg",
  notification: "/sounds/modern/notification.ogg",
};

const audioCache = {};

Object.entries(sounds).forEach(([type, path]) => {
  const audio = new Audio(path);
  audio.preload = "auto";
  audio.volume = 0.8;
  audioCache[type] = audio;
});

export function playChessSound(type = "move") {
  const audio = audioCache[type] || audioCache.move;

  audio.currentTime = 0;

  audio.play().catch((error) => {
    console.error("Chess sound error:", type, error);
  });
}
