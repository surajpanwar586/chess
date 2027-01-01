import { createRoot } from "react-dom/client";
import GameChat from "../src/components/GameChat";

export function mount(panel, ids) {
  createRoot(panel).render(<GameChat gameId={ids[3]} userId={ids[0]} opponentId={ids[1]} />);
}
