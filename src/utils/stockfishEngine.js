export class StockfishEngine {
  constructor(
    enginePath = "/engine/stockfish-19-lite-single.js"
  ) {
    this.worker = new Worker(enginePath);
    this.ready = false;
    this.busy = false;
    this.disposed = false;
    this.listeners = new Set();

    this.worker.onmessage = (event) => {
      const message = String(event.data).trim();

      if (message === "uciok") {
        this.send("isready");
      }

      if (message === "readyok") {
        this.ready = true;
      }

      if (message.startsWith("bestmove")) {
        this.busy = false;
      }

      this.listeners.forEach((listener) => {
        listener(message);
      });
    };

    this.worker.onerror = (error) => {
      this.ready = false;
      this.busy = false;
      console.error("Stockfish error:", error);
    };

    this.send("uci");
  }

  send(command) {
    if (!this.disposed) {
      this.worker.postMessage(command);
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  setSkillLevel(level) {
    if (!this.ready || this.busy) return false;

    const skill = Math.max(
      0,
      Math.min(20, Math.round(level))
    );

    this.send(
      `setoption name Skill Level value ${skill}`
    );

    return true;
  }

  newGame() {
    if (!this.ready || this.busy) return false;

    this.ready = false;
    this.send("ucinewgame");
    this.send("isready");

    return true;
  }

  playOpponent(fen, search) {
    if (!this.ready || this.busy) return false;
    this.send("setoption name UCI_LimitStrength value " + Boolean(search.elo));
    if (search.elo) this.send("setoption name UCI_Elo value " + search.elo);
    else this.setSkillLevel(20);
    this.send("setoption name MultiPV value " + (search.lines || 1));
    this.busy = true;
    this.send("position fen " + fen);
    this.send(search.lines ? "go depth " + search.depth : "go movetime " + search.time);
    return true;
  }

  calculateBestMove(fen, depth = 15) {
    if (!this.ready || this.busy) return false;

    this.busy = true;

    this.send(
      fen ? `position fen ${fen}` : "position startpos"
    );

    const searchDepth = Math.max(
      1,
      Math.min(30, Math.round(depth))
    );

    this.send(`go depth ${searchDepth}`);

    return true;
  }

  stop() {
    if (this.busy) {
      this.send("stop");
    }
  }

  destroy() {
    this.worker.terminate();
    this.listeners.clear();
    this.ready = false;
    this.busy = false;
    this.disposed = true;
  }
}
