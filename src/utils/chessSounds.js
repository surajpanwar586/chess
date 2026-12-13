
const sounds = {
  move: "/sounds/Move.mp3",
  capture: "/sounds/Capture.mp3",
  castle: "/sounds/Move.mp3",
  check: "/sounds/Capture.mp3",
  promotion: "/sounds/Confirmation.mp3",
  gameOver: "/sounds/Confirmation.mp3",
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
