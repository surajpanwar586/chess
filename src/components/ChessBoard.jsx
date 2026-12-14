import { StockfishEngine } from "../utils/stockfishEngine";
import GameResult from "./GameResult";
import { createCustomPieces } from "../utils/pieceThemes";
import CapturedPieces from "./CapturedPieces";
import BoardSettings from "./BoardSettings";
import { boardThemes } from "../utils/boardThemes";
import { playChessSound } from "../utils/chessSounds";
import MoveHistory from "./MoveHistory";
import { useState, useRef, useEffect } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";

export default function ChessBoard({ mode = "local", playerColor = "w" }) {
  const computerMode = mode === "computer";
  const [engineError, setEngineError] = useState("");
  const [gameVersion, setGameVersion] = useState(0);
  const cancelSearch = useRef(null);
  const game = useRef(new Chess());

  const [position, setPosition] = useState(game.current.fen());
  const [viewIndex, setViewIndex] = useState(null);
  const analysisGame = useRef(null);

const [analysisMode, setAnalysisMode] = useState(false);

const [analysisPosition, setAnalysisPosition] = useState(null);

const [analysisMoves, setAnalysisMoves] = useState([]);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [squareStyles, setSquareStyles] = useState({});
  const [promotion, setPromotion] = useState(null);
  const [showGameResult, setShowGameResult] = useState(false); 
const [soundEnabled, setSoundEnabled] = useState(
  () => localStorage.getItem("chess-sound") !== "false"
);

const [boardTheme, setBoardTheme] = useState(
  () => localStorage.getItem("chess-theme") || "green"
);
const [pieceTheme, setPieceTheme] = useState(
  () => localStorage.getItem("chess-piece-theme") || "cburnett"
);
const [showLegalMoves, setShowLegalMoves] = useState(
  () => localStorage.getItem("chess-dots") !== "false"
);

useEffect(() => {
  localStorage.setItem("chess-sound", String(soundEnabled));
  localStorage.setItem("chess-theme", boardTheme);
  localStorage.setItem("chess-dots", String(showLegalMoves));
}, [soundEnabled, boardTheme, showLegalMoves]);

const activeTheme =
  boardThemes[boardTheme] || boardThemes.green;
  useEffect(() => {
  localStorage.setItem("chess-piece-theme", pieceTheme);
}, [pieceTheme]);

  const [boardOrientation, setBoardOrientation] = useState(
  () => computerMode ? (playerColor === "b" ? "black" : "white") : localStorage.getItem("chess-orientation") === "black"
    ? "black"
    : "white"
);

useEffect(() => {
  if (computerMode) return;
  localStorage.setItem(
    "chess-orientation",
    boardOrientation
  );
}, [boardOrientation, computerMode]);

function flipBoard() {
  setBoardOrientation((previous) =>
    previous === "white" ? "black" : "white"
  );
}


function startAnalysis() {
  const history = game.current.history({
    verbose: true,
  });

  const index =
    viewIndex === null ? history.length : viewIndex;

  const branch = new Chess(
    history[0]?.before || game.current.fen()
  );

  for (let i = 0; i < index; i++) {
    branch.move({
      from: history[i].from,
      to: history[i].to,
      ...(history[i].promotion
        ? { promotion: history[i].promotion }
        : {}),
    });
  }

  analysisGame.current = branch;

  setAnalysisPosition(branch.fen());
  setAnalysisMoves([]);
  setAnalysisMode(true);
  clearSelection();
}

function exitAnalysis() {
  analysisGame.current = null;

  setAnalysisMode(false);
  setAnalysisPosition(null);
  setAnalysisMoves([]);
  setPromotion(null);
  clearSelection();
}

function undoAnalysisMove() {
  if (!analysisGame.current || !analysisMoves.length) {
    return;
  }

  analysisGame.current.undo();

  setAnalysisPosition(
    analysisGame.current.fen()
  );

  setAnalysisMoves((previous) =>
    previous.slice(0, -1)
  );

  setPromotion(null);
  clearSelection();

  if (soundEnabled) {
    playChessSound("move");
  }
}



function navigateHistory(index) {
  if (analysisMode) return;

  const history = game.current.history({
    verbose: true,
  });

  const total = history.length;

  const target = Math.max(
    0,
    Math.min(index, total)
  );

  const current = viewIndex === null
    ? total
    : viewIndex;

  if (target === current || promotion) return;
  if (computerMode) cancelSearch.current?.();

  clearSelection();

  setViewIndex(
    target === total ? null : target
  );

  if (soundEnabled) {
    const move = history[
      Math.max(current, target) - 1
    ];

    if (move?.captured) {
      playChessSound("capture");
    } else {
      playChessSound("move");
    }
  }
}


const replayHistory = game.current.history({
  verbose: true,
});

const totalMoves = replayHistory.length;

const currentViewIndex =
  viewIndex === null ? totalMoves : viewIndex;

const isReviewing = viewIndex !== null;

const displayedPosition = !isReviewing
  ? position
  : viewIndex === 0
    ? replayHistory[0]?.before || position
    : replayHistory[viewIndex - 1]?.after || position;

useEffect(() => {
  function handleKeyDown(event) {
    if (
      ["INPUT", "TEXTAREA", "SELECT"].includes(
        event.target.tagName
      ) || event.target.isContentEditable
    ) return;

    if (promotion || analysisMode) return;

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      navigateHistory(currentViewIndex - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      navigateHistory(currentViewIndex + 1);
    }
  }

  window.addEventListener("keydown", handleKeyDown);

  return () => {
    window.removeEventListener(
      "keydown",
      handleKeyDown
    );
  };
}, [currentViewIndex, totalMoves, promotion, analysisMode, soundEnabled]);



  const currentGame =
  analysisMode && analysisGame.current
    ? analysisGame.current
    : game.current;
const isGameOver = currentGame.isGameOver();
const computerTurn = computerMode && !analysisMode &&
  !game.current.isGameOver() && game.current.turn() !== playerColor;

// One isolated search per computer turn. Cleanup cancels stale searches.
useEffect(() => {
  if (!computerTurn || isReviewing || promotion) return;
  let active = true;
  let engine;
  let unsubscribe;
  let timeout;
  const fen = game.current.fen();
  function cleanup() {
    if (!active) return;
    active = false;
    clearTimeout(timeout);
    unsubscribe?.();
    engine?.destroy();
    if (cancelSearch.current === cleanup) cancelSearch.current = null;
  }
  function fail(message) {
    if (!active) return;
    setEngineError(message);
    cleanup();
  }
  setEngineError("");
  try {
    engine = new StockfishEngine();
    cancelSearch.current = cleanup;
    timeout = setTimeout(() => fail("Engine timed out. Restart to retry."), 30000);
    unsubscribe = engine.subscribe((message) => {
      if (!active) return;
      if (message === "readyok") {
        engine.setSkillLevel(20);
        if (!engine.calculateBestMove(fen, 15)) fail("Engine could not start search.");
      }
      if (message.startsWith("bestmove")) {
        const uci = message.split(/\s+/)[1] || "";
        if (game.current.fen() !== fen) { cleanup(); return; }
        if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) ||
            !makeMove(uci.slice(0, 2), uci.slice(2, 4), uci[4])) {
          fail("Engine returned an invalid move. Restart to retry.");
          return;
        }
        cleanup();
      }
    });
  } catch (error) {
    fail("Unable to load Stockfish. Restart to retry.");
  }
  return cleanup;
}, [computerTurn, position, isReviewing, promotion, gameVersion, playerColor]);

function clearSelection() {
  setSelectedSquare(null);
  setSquareStyles({});
}

function restartGame() {
  cancelSearch.current?.();
  setEngineError("");
  setGameVersion(v => v + 1);
  setShowGameResult(false);
  exitAnalysis();
  setViewIndex(null);
  game.current.reset();
  setPosition(game.current.fen());
  setPromotion(null);
  clearSelection();
}

function getGameStatus() {
  if (computerTurn && !isReviewing) return engineError || "Stockfish is thinking…";
  if (isReviewing && !analysisMode) {
    return `Reviewing game — ${currentViewIndex}/${totalMoves}`;
  }
  const chess = currentGame;
  const turn = chess.turn() === "w" ? "White" : "Black";
  if (chess.isCheckmate()) return `Checkmate — ${turn === "White" ? "Black" : "White"} wins`;
  if (chess.isStalemate()) return "Draw — Stalemate";
  if (chess.isInsufficientMaterial()) return "Draw — Insufficient material";
  if (chess.isThreefoldRepetition()) return "Draw — Threefold repetition";
  if (chess.isDrawByFiftyMoves()) return "Draw — Fifty-move rule";
  if (chess.isDraw()) return "Draw";
  return `${turn} to move${chess.isCheck() ? " — Check" : ""}`;
}

function makeMove(from, to, promotionPiece) {
  try {
    const activeGame = analysisMode
      ? analysisGame.current
      : game.current;

    const move = activeGame.move({
      from,
      to,
      ...(promotionPiece
        ? { promotion: promotionPiece }
        : {}),
    });

    if (analysisMode) {
      setAnalysisPosition(activeGame.fen());

      setAnalysisMoves((previous) => [
        ...previous,
        move.san,
      ]);
    } else {
  setPosition(activeGame.fen());

  if (activeGame.isGameOver()) {
    setShowGameResult(true);
  }
}

    clearSelection();

    if (soundEnabled) {
      if (activeGame.isCheckmate()) {
        playChessSound("checkmate");
      } else if (activeGame.isDraw()) {
        playChessSound("draw");
      } else if (move.promotion) {
        playChessSound("promotion");
      } else if (activeGame.isCheck()) {
        playChessSound("check");
      } else if (
        move.flags.includes("k") ||
        move.flags.includes("q")
      ) {
        playChessSound("castle");
      } else if (move.captured) {
        playChessSound("capture");
      } else {
        playChessSound("move");
      }
    }

    return true;
  } catch {
    return false;
  }
}



  
function attemptMove(from, to) {
  if (computerTurn) return false;
  if (isReviewing && !analysisMode) return false;

  const activeGame = analysisMode
    ? analysisGame.current
    : game.current;

  if (
    promotion ||
    !to ||
    activeGame.isGameOver()
  ) return false;

  const moves = activeGame.moves({
    square: from,
    verbose: true,
  });

  const matchingMoves = moves.filter(
    (move) => move.to === to
  );

  if (matchingMoves.length === 0) return false;

  if (matchingMoves.some((move) => move.promotion)) {
    setPromotion({
      from,
      to,
      color: activeGame.turn(),
    });

    clearSelection();
    return false;
  }

  return makeMove(from, to);
}


  function choosePromotion(piece) {
    if (!promotion) return;

    makeMove(promotion.from, promotion.to, piece);
    setPromotion(null);
  }

  function highlightMoves(square) {
    const moves = currentGame.moves({
      square,
      verbose: true,
    });

    if (moves.length === 0) {
      clearSelection();
      return;
    }

    const styles = {};

    styles[square] = {
      backgroundColor: "rgba(255, 215, 0, 0.55)",
    };

    moves.forEach((move) => {
      styles[move.to] = {
        background: currentGame.get(move.to)
          ? "radial-gradient(circle, transparent 58%, rgba(0,0,0,0.3) 60%)"
          : "radial-gradient(circle, rgba(0,0,0,0.25) 22%, transparent 24%)",
      };
    });

    setSelectedSquare(square);
    setSquareStyles(styles);
  }

  
function onSquareClick({ square }) {
  if (computerTurn) return;
  if (isReviewing && !analysisMode) return;

  if (promotion || currentGame.isGameOver()) return;

  if (selectedSquare === square) {
    clearSelection();
    return;
  }

  if (selectedSquare) {
    const moves = currentGame.moves({
      square: selectedSquare,
      verbose: true,
    });

    if (moves.some((move) => move.to === square)) {
      attemptMove(selectedSquare, square);
      return;
    }
  }

  const piece = currentGame.get(square);

  if (piece && piece.color === currentGame.turn()) {
    highlightMoves(square);
  } else {
    clearSelection();
  }
}


  function onPieceDrop({ sourceSquare, targetSquare }) {
    if (!targetSquare || promotion) return false;

    return attemptMove(sourceSquare, targetSquare);
  }

  const displaySquareStyles = showLegalMoves
  ? { ...squareStyles }
  : selectedSquare
    ? {
        [selectedSquare]: {
          backgroundColor: "rgba(255, 215, 0, 0.55)",
        },
      }
    : {};

   // NEW CODE STARTS HERE

const moveHistory = currentGame.history({
  verbose: true,
});

const lastMove = analysisMode
  ? moveHistory[moveHistory.length - 1]
  : moveHistory[currentViewIndex - 1];

if (lastMove) {
  [lastMove.from, lastMove.to].forEach((square) => {
    displaySquareStyles[square] = {
      backgroundColor: "rgba(235, 215, 45, 0.45)",
      ...displaySquareStyles[square],
    };
  });
}

// NEW CODE ENDS HERE

    

if ((!isReviewing || analysisMode) && currentGame.isCheck()) {
  currentGame.board().flat().forEach((piece) => {
    if (
      piece &&
      piece.type === "k" &&
      piece.color === currentGame.turn()
    ) {
      displaySquareStyles[piece.square] = {
        background:
          "radial-gradient(circle, #ff3333, #991b1b)",
      };
    }
  });
}

  const options = {
    pieces: createCustomPieces(pieceTheme),
    position: analysisMode
  ? analysisPosition
  : displayedPosition,
    onPieceDrop,
    onSquareClick,
    squareStyles: displaySquareStyles,
    allowDragging:
  !promotion &&
  !computerTurn &&
  !isGameOver &&
  (!isReviewing || analysisMode),
    boardOrientation: boardOrientation,
    darkSquareStyle: {
      backgroundColor: activeTheme.dark,
  },
    lightSquareStyle: {
      backgroundColor: activeTheme.light,
},
  };

  const promotionPieces = [
    { type: "q", name: "Queen", white: "♕", black: "♛" },
    { type: "r", name: "Rook", white: "♖", black: "♜" },
    { type: "b", name: "Bishop", white: "♗", black: "♝" },
    { type: "n", name: "Knight", white: "♘", black: "♞" },
  ];

  return (
    <div className="chess-game-layout">

{showGameResult && !analysisMode && game.current.isGameOver() && (
  <GameResult
    game={game.current}
    onNewGame={restartGame}
    onReview={() => {
      setShowGameResult(false);
      navigateHistory(totalMoves - 1);
    }}
  />
)}


    <div className="chess-board-container">
      <div className={`game-status ${isGameOver ? "game-over" : ""}`}>
  <span>{getGameStatus()}</span>

  <div className="game-controls">
    <button
  onClick={flipBoard}
  title="Flip board"
  aria-label="Flip board"
>
  ⇅
</button>
  <button
    onClick={() => setSoundEnabled(!soundEnabled)}
    title={soundEnabled ? "Mute sound" : "Enable sound"}
    aria-pressed={soundEnabled}
  >
    {soundEnabled ? "🔊" : "🔇"}
  </button>

  <button onClick={restartGame}>
    Restart
  </button>
</div>
</div>


<CapturedPieces
  moves={currentGame.history({ verbose: true })}
  color={boardOrientation === "white" ? "b" : "w"}
/>

<Chessboard options={options} />

<CapturedPieces
  moves={game.current.history({ verbose: true })}
  color={boardOrientation === "white" ? "w" : "b"}
/>




      {promotion && (
        <div className="promotion-overlay">
          <div className="promotion-dialog">
            <h3>Promote your pawn</h3>
            <p>Choose a piece</p>

            <div className="promotion-options">
              {promotionPieces.map((piece) => (
                <button
                  key={piece.type}
                  onClick={() => choosePromotion(piece.type)}
                >
                  <span>
                    {promotion.color === "w"
                      ? piece.white
                      : piece.black}
                  </span>
                  {piece.name}
                </button>
              ))}
            </div>

            <button
              className="promotion-cancel"
              onClick={() => setPromotion(null)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>

    
<div className="chess-side-panel">

<div className="analysis-panel">
  <h3>Game Analysis</h3>

  {!analysisMode ? (
    <button
      onClick={startAnalysis}
      disabled={!!promotion || computerTurn}
    >
      Explore Position
    </button>
  ) : (
    <>
      <div className="analysis-indicator">
        Analysis Mode Active
      </div>

      <p>Original game is protected.</p>

      <div className="analysis-moves">
        {analysisMoves.length > 0
          ? analysisMoves.join(" ")
          : "Make an alternative move."}
      </div>

      <button
        onClick={undoAnalysisMove}
        disabled={analysisMoves.length === 0}
      >
        Undo Analysis Move
      </button>

      <button onClick={exitAnalysis}>
        Return to Original Game
      </button>
    </>
  )}
</div>

  <MoveHistory
  moves={game.current.history()}
  currentIndex={currentViewIndex}
  onNavigate={navigateHistory}
/>

  <BoardSettings
  boardTheme={boardTheme}
  setBoardTheme={setBoardTheme}
  soundEnabled={soundEnabled}
  setSoundEnabled={setSoundEnabled}
  showLegalMoves={showLegalMoves}
  setShowLegalMoves={setShowLegalMoves}
  pieceTheme={pieceTheme}
  setPieceTheme={setPieceTheme}
/>
</div>

  </div>
  );
}
