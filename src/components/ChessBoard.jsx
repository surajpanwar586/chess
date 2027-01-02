import { Label } from "../context/Language";
import { useLanguage } from "../context/useLanguage";
import { choosePracticeMove, practiceSearch, recordVariation } from "../utils/practiceMoves";
import { coachWarning } from "../utils/coach";
import CoachWarning from "./CoachWarning";
import OpeningName from "./OpeningName";
import GameReview from "./GameReview";
import { Link } from "react-router-dom";
import EvaluationBar from "./EvaluationBar";
import { StockfishEngine } from "../utils/stockfishEngine";
import {
  generatePGN,
  downloadPGN,
} from "../utils/pgnExport";
import GameResult from "./GameResult";
import { createCustomPieces } from "../utils/pieceThemes";
import CapturedPieces from "./CapturedPieces";
import BoardSettings from "./BoardSettings";
import { boardThemes } from "../utils/boardThemes";
import { playChessSound } from "../utils/chessSounds";
import MoveHistory from "./MoveHistory";
import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useEffectEvent,
} from "react";

import { useSettings } from "../context/useSettings";
import { DEFAULT_SETTINGS } from "../utils/settings";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  gameStorageKey,
  readSavedGame,
  saveUnfinishedGame,
  clearSavedGame,
} from "../utils/gamePersistence";

// Wait for the initial auth event before opening any saved game.
// Remount the game on identity changes, not on token refreshes.
export default function ChessBoard(props) {
  const { authReady, userId } = useSettings();
  if (!authReady) return <p role="status"><Label>Loading game…</Label></p>;

  const storageKey = gameStorageKey(userId, props.mode ?? "local");
  return <ScopedChessBoard key={storageKey} {...props} storageKey={storageKey} />;
}

// Render a stable position. Keep the mutable engine in event handlers only.
// FEN alone cannot represent history, PGN headers or repetition.
function boardSnapshot(chess) {
  const fen = chess.fen();
  const moves = chess.history({ verbose: true });
  return {
    fen, moves, board: new Chess(fen), pgn: chess.pgn(),
    repeated: chess.isThreefoldRepetition(),
    notation: moves.map(move => move.san),
  };
}

function ScopedChessBoard({
  mode = "local",
  playerColor = "w",
  bot = null,
  storageKey,
  initialGame,
  practiceFen,
  initialSaveFailed = false,
}) {
  const { t, language } = useLanguage();
  const computerMode = mode === "computer";
  const [coach, setCoach] = useState(false);
  const [warning, setWarning] = useState(null);
  const botRating = bot?.rating ?? 3200;
  const botName = bot?.name ?? "Stockfish";
  const [engineError, setEngineError] = useState("");
  const [gameVersion, setGameVersion] = useState(0);
  const cancelSearch = useRef(null);
  const cancelHint = useRef(null);
 const [hintMove, setHintMove] = useState(null);
 const [hintLoading, setHintLoading] = useState(false);
 const [hintError, setHintError] = useState("");
  const botId = bot?.id ?? null;
  const [startingGame] = useState(() => {
    if (practiceFen) return new Chess(practiceFen);
    if (initialGame !== undefined) return initialGame ?? new Chess();
    const saved = readSavedGame(storageKey, mode);
    if (saved && (!computerMode || (
      saved.playerColor === playerColor && saved.botId === botId
    ))) return saved.game;
    return new Chess();
  });
  const game = useRef(startingGame);
  const [saveFailed, setSaveFailed] = useState(initialSaveFailed);

  // Cancel engine callbacks before a different account's board is mounted.
  useLayoutEffect(() => () => {
    cancelSearch.current?.();
    cancelHint.current?.();
  }, []);

  function persistGame(chess) {
    if (practiceFen) return;
    const saved = saveUnfinishedGame(storageKey, chess, {
      mode, playerColor, botId,
    });
    setSaveFailed(!saved);
  }

  const [live, setLive] = useState(() => boardSnapshot(startingGame));
  const position = live.fen;
  const [viewIndex, setViewIndex] = useState(null);
  const analysisGame = useRef(null);

const [engineOn, setEngineOn] = useState(true);
const [suggestion, setSuggestion] = useState(null);
const [analysisMode, setAnalysisMode] = useState(false);

const [branchView, setBranchView] = useState(null);
const analysisPosition = branchView?.fen ?? null;

const [analysisMoves, setAnalysisMoves] = useState([]);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [squareStyles, setSquareStyles] = useState({});
  const [promotion, setPromotion] = useState(null);
  const [showGameResult, setShowGameResult] = useState(false); 
  const [resignedColor, setResignedColor] = useState(null);

// Shared guest and account preferences.
const {
  settings,
  updateSettings,
  canEditSettings,
  isAuthenticated,
  settingsStatus,
  settingsError,
  saveStatus,
  saveError,
  retrySettingsLoad,
  retrySettingsSave,
} = useSettings();

const {
  soundEnabled,
  boardTheme,
  pieceTheme,
  showLegalMoves,
} = settings;

// Preserve the existing BoardSettings component interface.
function setSoundEnabled(value) {
  return updateSettings({ soundEnabled: value });
}

function setBoardTheme(value) {
  return updateSettings({ boardTheme: value });
}

function setPieceTheme(value) {
  return updateSettings({ pieceTheme: value });
}

function setShowLegalMoves(value) {
  return updateSettings({ showLegalMoves: value });
}

const activeTheme =
  boardThemes[boardTheme] || boardThemes.green;

// Keep the latest sound preference available to
// asynchronous computer move callbacks.
const soundEnabledRef = useRef(soundEnabled);

useLayoutEffect(() => {
  soundEnabledRef.current = soundEnabled;
}, [soundEnabled]);


  const [boardOrientation, setBoardOrientation] = useState(() => {
    if (computerMode) return playerColor === "b" ? "black" : "white";
    try {
      return localStorage.getItem("chess-orientation") === "black" ? "black" : "white";
    } catch {
      return "white";
    }
  });

useEffect(() => {
  if (computerMode) return;
  try {
    localStorage.setItem("chess-orientation", boardOrientation);
  } catch {
    // Orientation is optional; blocked storage must not stop play.
  }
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

  setBranchView(boardSnapshot(branch));
  setAnalysisMoves([]);
  setAnalysisMode(true);
  clearSelection();
}

function exitAnalysis() {
  setSuggestion(null);
  analysisGame.current = null;

  setAnalysisMode(false);
  setBranchView(null);
  setAnalysisMoves([]);
  setPromotion(null);
  clearSelection();
}

function undoAnalysisMove() {
  if (!analysisGame.current || !analysisMoves.length) {
    return;
  }

  analysisGame.current.undo();

  setBranchView(boardSnapshot(analysisGame.current));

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
  if (computerMode) {
    cancelSearch.current?.();
    setEngineError("");
  }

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


const replayHistory = live.moves;

const totalMoves = replayHistory.length;

const currentViewIndex =
  viewIndex === null ? totalMoves : viewIndex;

const isReviewing = viewIndex !== null;

const displayedPosition = !isReviewing
  ? position
  : viewIndex === 0
    ? replayHistory[0]?.before || position
    : replayHistory[viewIndex - 1]?.after || position;

const onHistoryKey = useEffectEvent(index => navigateHistory(index));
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
      onHistoryKey(currentViewIndex - 1);
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      onHistoryKey(currentViewIndex + 1);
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



const snapshot = branchView ?? live;
const currentGame = snapshot.board;
const isGameOver =
  snapshot.repeated || currentGame.isGameOver() ||
  (!analysisMode && resignedColor !== null);

const computerTurn =
  computerMode &&
  !analysisMode &&
  resignedColor === null &&
  !isGameOver &&
  live.board.turn() !== playerColor;
  useEffect(() => {
  clearHint();

  return () => {
    cancelHint.current?.();
  };
}, [
  position,
  gameVersion,
  isReviewing,
  analysisMode,
  promotion,
  computerTurn,
  isGameOver,
]);

const playEngineMove = useEffectEvent((from, to, piece) => makeMove(from, to, piece));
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
  try {
    cancelSearch.current = cleanup;
    const search = practiceSearch(botRating);
    const variations = { depth: 0, moves: new Map() };
    engine = new StockfishEngine();
    timeout = setTimeout(() => fail("Engine timed out. Restart to retry."), 30000);
    unsubscribe = engine.subscribe((message) => {
      if (!active) return;
      if (message === "readyok" && !engine.playOpponent(fen, search)) {
        fail("Engine could not start search.");
        return;
      }
      if (search.lines && message.startsWith("info depth")) recordVariation(variations, message);
      if (message.startsWith("bestmove")) {
        const best = message.split(/\s+/)[1] || "";
        const uci = choosePracticeMove(search, variations, best);
        if (game.current.fen() !== fen) { cleanup(); return; }
        if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) ||
            !playEngineMove(uci.slice(0, 2), uci.slice(2, 4), uci[4])) {
          fail("Engine returned an invalid move. Restart to retry.");
          return;
        }
        cleanup();
      }
    });
  } catch {
    fail("Unable to load Stockfish. Restart to retry.");
  }
  return cleanup;
}, [
  computerTurn,
  position,
  isReviewing,
  promotion,
  gameVersion,
  playerColor,
  botId,
  botRating
]);
function clearHint() {
  cancelHint.current?.();
  setHintMove(null);
  setHintLoading(false);
  setHintError("");
}

function requestHint() {
  if (
    computerTurn ||
    analysisMode ||
    isReviewing ||
    promotion ||
    isGameOver ||
    cancelHint.current
  ) return;

  clearHint();
  clearSelection();
  setHintLoading(true);

  const fen = game.current.fen();

  let active = true;
  let engine;
  let unsubscribe;
  let timeout;

  function cleanup() {
    if (!active) return;

    active = false;
    clearTimeout(timeout);
    unsubscribe?.();
    engine?.destroy();

    if (cancelHint.current === cleanup) {
      cancelHint.current = null;
    }
  }

  function fail(message) {
    if (!active) return;

    cleanup();
    setHintLoading(false);
    setHintError(message);
  }

  try {
    engine = new StockfishEngine();
    cancelHint.current = cleanup;

    timeout = setTimeout(() => {
      fail("Hint timed out. Please try again.");
    }, 15000);

    unsubscribe = engine.subscribe((message) => {
      if (!active) return;

      if (game.current.fen() !== fen) {
        cleanup();
        setHintLoading(false);
        return;
      }

      if (message === "readyok") {
        if (
          !engine.setSkillLevel(20) ||
          !engine.calculateBestMove(fen, 12)
        ) {
          fail("Unable to calculate hint.");
        }
      }

      if (message.startsWith("bestmove")) {
        const uci = message.split(/\s+/)[1] || "";

        const legalMove = game.current
          .moves({ verbose: true })
          .find(
            (move) =>
              move.from +
              move.to +
              (move.promotion || "") === uci
          );

        if (!legalMove) {
          fail("No valid hint available.");
          return;
        }

        setHintMove({
          from: legalMove.from,
          to: legalMove.to,
          san: legalMove.san,
        });

        setHintLoading(false);
        cleanup();
      }
    });
  } catch {
    fail("Unable to load hint engine.");
  }
}

function clearSelection() {
  setSelectedSquare(null);
  setSquareStyles({});
}
function undoMove() {
  if (
  analysisMode ||
  isReviewing ||
  promotion ||
  isGameOver
) return;

  const chess = game.current;

  const history = chess.history({ verbose: true });

  if (history.length === 0) return;

  if (
    computerMode &&
    !history.some((move) => move.color === playerColor)
  ) return;

  cancelSearch.current?.();

  if (computerMode) {
    do {
      chess.undo();
    } while (
      chess.turn() !== playerColor &&
      chess.history().length > 0
    );
  } else {
    chess.undo();
  }

  persistGame(chess);
  setEngineError("");
  setGameVersion((v) => v + 1);
  setLive(boardSnapshot(chess));
  setViewIndex(null);
  setPromotion(null);
  setShowGameResult(false);

  clearSelection();

  if (soundEnabled) {
    playChessSound("move");
  }
}
function exportPGN() {
  const pgn = generatePGN({
    game: game.current,
    computerMode,
    playerColor,
    botName: bot ? `${bot.name} (${bot.strength})` : botName,
    resignedColor,
  });

  downloadPGN(pgn);
}

function resignGame() {
  if (
    analysisMode ||
    isReviewing ||
    promotion ||
    isGameOver
  ) return;

  const color = computerMode
    ? playerColor
    : game.current.turn();

  const playerName =
    color === "w" ? "White" : "Black";

  const confirmed = window.confirm(
    language === "hi" ? `${t(playerName)}, क्या आप हार मानना चाहते हैं?` : `${playerName}, are you sure you want to resign?`
  );

  if (!confirmed) return;

  cancelSearch.current?.();
  clearHint();
  clearSelection();

  setEngineError("");
  if (!practiceFen) setSaveFailed(!clearSavedGame(storageKey));
  setResignedColor(color);
  setShowGameResult(true);
}
function restartGame() {
  cancelSearch.current?.();
  clearHint();
  setResignedColor(null);
  setEngineError("");
  setGameVersion(v => v + 1);
  setShowGameResult(false);
  exitAnalysis();
  setViewIndex(null);
  if (practiceFen) game.current.load(practiceFen);
  else game.current.reset();
  persistGame(game.current);
  setLive(boardSnapshot(game.current));
  setPromotion(null);
  clearSelection();
}

function getGameStatus() {
  if (computerTurn && !isReviewing) {
  return engineError || (language === "hi" ? `${t(botName)} सोच रहा है…` : `${botName} is thinking…`);
}
  if (isReviewing && !analysisMode) {
    return `${language === "hi" ? "खेल की समीक्षा" : "Reviewing game"} — ${currentViewIndex}/${totalMoves}`;
  }
  if (!analysisMode && resignedColor !== null) {
  const loser =
    resignedColor === "w" ? "White" : "Black";

  const winner =
    resignedColor === "w" ? "Black" : "White";

  return `${loser} resigned — ${winner} wins`;
}
  const chess = currentGame;
  const turn = chess.turn() === "w" ? "White" : "Black";
  if (chess.isCheckmate()) return `Checkmate — ${turn === "White" ? "Black" : "White"} wins`;
  if (chess.isStalemate()) return "Draw — Stalemate";
  if (chess.isInsufficientMaterial()) return "Draw — Insufficient material";
  if (snapshot.repeated) return "Draw — Threefold repetition";
  if (chess.isDrawByFiftyMoves()) return "Draw — Fifty-move rule";
  if (chess.isDraw()) return "Draw";
  return t(`${turn} to move`) + (chess.isCheck() ? t(" — Check") : "");
}

function makeMove(from, to, promotionPiece) {
  if (isGameOver) return false;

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
      setBranchView(boardSnapshot(activeGame));

      setAnalysisMoves((previous) => [
        ...previous,
        move.san,
      ]);
    } else {
  // Save the real game immediately, never the analysis branch.
  persistGame(activeGame);
  setLive(boardSnapshot(activeGame));

  if (activeGame.isGameOver()) {
    setShowGameResult(true);
  }
}

   clearSelection();

if (soundEnabledRef.current) {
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
  if (computerTurn || isGameOver) return false;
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

  return playCandidate(from, to);
}

function playCandidate(from, to, promotionPiece) {
  if (computerMode && coach && !analysisMode) {
    const risk = coachWarning(game.current.fen(), { from, to, promotion: promotionPiece });
    if (risk) {
      clearSelection();
      clearHint();
      setWarning(risk);
      return false;
    }
  }
  return makeMove(from, to, promotionPiece);
}


  function choosePromotion(piece) {
    if (!promotion) return;

    playCandidate(promotion.from, promotion.to, piece);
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
        backgroundImage: currentGame.get(move.to)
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

  if (promotion || isGameOver) return;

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

const moveHistory = snapshot.moves;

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
        backgroundImage:
          "radial-gradient(circle, #ff3333, #991b1b)",
      };
    }
  });
}
if (
  hintMove &&
  !computerTurn &&
  !isReviewing &&
  !analysisMode &&
  !promotion &&
  !isGameOver
) {
  displaySquareStyles[hintMove.from] = {
    ...displaySquareStyles[hintMove.from],
    boxShadow: "inset 0 0 0 4px #22c55e",
  };

  displaySquareStyles[hintMove.to] = {
    ...displaySquareStyles[hintMove.to],
    boxShadow: "inset 0 0 0 4px #22c55e",
    backgroundColor: "rgba(34, 197, 94, 0.45)",
  };
}
  const options = {
    arrows: analysisMode && engineOn && !isGameOver && !promotion &&
      suggestion?.fen === analysisPosition ? [suggestion.arrow] : [],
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

{showGameResult && !analysisMode && isGameOver && (
  <GameResult
    game={live.board}
    repeated={live.repeated}
    resignedColor={resignedColor}
    onNewGame={restartGame}
    onReview={() => {
      setShowGameResult(false);
      navigateHistory(totalMoves - 1);
    }}
  />
)}


    <div className="chess-board-container">
      {computerMode && !analysisMode && <div className="coach-switch">
        <label><input type="checkbox" checked={coach} onChange={e => setCoach(e.target.checked)} />
          <Label>Coach mode</Label></label>
        {coach && <small><Label>Use Hint for a suggestion. The coach checks for immediate material losses.</Label></small>}
      </div>}
      {warning && <CoachWarning warning={warning} cancel={() => setWarning(null)}
        hint={() => { setWarning(null); requestHint(); }}
        accept={() => {
          const { from, to, promotion } = warning.played;
          setWarning(null);
          makeMove(from, to, promotion);
        }} />}
      <OpeningName moves={moveHistory}
        ply={analysisMode ? moveHistory.length : currentViewIndex} />
      <div className={`game-status ${isGameOver ? "game-over" : ""}`}>
  <span>{t(getGameStatus())}</span>

  <div className="game-controls">
    <button
  onClick={flipBoard}
  title={t("Flip board")}
  aria-label={t("Flip board")}
>
  ⇅
</button>
  <button
  onClick={() => setSoundEnabled(!soundEnabled)}
  title={t(soundEnabled ? "Mute sound" : "Enable sound")}
  aria-pressed={soundEnabled}
  disabled={!canEditSettings}
>
  {soundEnabled ? "🔊" : "🔇"}
</button>

  <button onClick={restartGame}>
    <Label>Restart</Label>
  </button>
</div>
</div>


<CapturedPieces
  moves={moveHistory}
  color={boardOrientation === "white" ? "b" : "w"}
  pieceTheme={pieceTheme}

/>

{saveFailed && (
  <p role="alert">Unable to save this game in this browser. Refreshing may lose your progress.</p>
)}
{analysisMode && (
  <div className="analysis-tools">
    <button type="button" aria-pressed={engineOn} onClick={() => {
      setSuggestion(null);
      setEngineOn(value => !value);
    }}>
      <Label>{engineOn ? "Engine on" : "Engine off"}</Label>
    </button>
    {engineOn && (
      <EvaluationBar key={analysisPosition} fen={analysisPosition}
        orientation={boardOrientation} gameOver={isGameOver}
        onSuggestion={setSuggestion} />
    )}
  </div>
)}
<Chessboard options={options} />

<CapturedPieces
  moves={replayHistory}
  color={boardOrientation === "white" ? "w" : "b"}
  pieceTheme={pieceTheme}

/>
<div className="game-action-buttons">
  <button
    onClick={undoMove}
    disabled={
      analysisMode ||
      isReviewing ||
      !!promotion ||
      isGameOver ||
      totalMoves === 0 ||
      (
        computerMode &&
        !replayHistory.some(
          (move) => move.color === playerColor
        )
      )
    }
  >
      <Label>↶ Undo</Label>
  </button>

  <button
    onClick={requestHint}
    disabled={
      hintLoading ||
      computerTurn ||
      analysisMode ||
      isReviewing ||
      !!promotion ||
      isGameOver
    }
  >
    <Label>{hintLoading ? "Thinking…" : "💡 Hint"}</Label>
  </button>

  <button
    onClick={resignGame}
    disabled={
      analysisMode ||
      isReviewing ||
      !!promotion ||
      isGameOver
    }
  >
    <Label>⚑ Resign</Label>
  </button>

  <button
    onClick={exportPGN}
    title={t("Download game as PGN")}
  >
    ↓ PGN
  </button>
</div>

{(hintLoading || hintMove || hintError) && (
  <div
    className={`hint-message ${hintError ? "hint-error" : ""}`}
    role="status"
  >
    {hintLoading
      ? t("Stockfish is calculating a hint...")
      : hintError
        ? hintError
        : `${language === "hi" ? "सुझाई गई चाल" : "Suggested move"}: ${hintMove.san} (${hintMove.from} → ${hintMove.to})`}
  </div>
)}


      {promotion && (
        <div className="promotion-overlay">
          <div className="promotion-dialog">
            <h3><Label>Promote your pawn</Label></h3>
            <p><Label>Choose a piece</Label></p>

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
                  <Label>{piece.name}</Label>
                </button>
              ))}
            </div>

            <button
              className="promotion-cancel"
              onClick={() => setPromotion(null)}
            >
              <Label>Cancel</Label>
            </button>
          </div>
        </div>
      )}
    </div>

    
<div className="chess-side-panel">

<div className="analysis-panel">
  <h3><Label>Game Analysis</Label></h3>
  <Link className="analysis-import" to="/analysis" state={{
    fen: analysisMode ? analysisPosition : displayedPosition,
    pgn: snapshot.pgn,
    ply: analysisMode ? moveHistory.length : currentViewIndex,
  }}>
    <Label>Import PGN / FEN or edit position</Label>
  </Link>
  {isGameOver && !analysisMode && totalMoves > 0 && (
    <GameReview moves={replayHistory} ply={currentViewIndex} onSelect={navigateHistory} />
  )}

  {!analysisMode ? (
    <button
      onClick={startAnalysis}
      disabled={!!promotion || computerTurn}
    >
      <Label>Explore Position</Label>
    </button>
  ) : (
    <>
      <div className="analysis-indicator">
        <Label>Analysis Mode Active</Label>
      </div>

      <p><Label>Original game is protected.</Label></p>

      <div className="analysis-moves">
        {analysisMoves.length > 0
          ? analysisMoves.join(" ")
          : "Make an alternative move."}
      </div>

      <button
        onClick={undoAnalysisMove}
        disabled={analysisMoves.length === 0}
      >
        <Label>Undo Analysis Move</Label>
      </button>

      <button onClick={exitAnalysis}>
        <Label>Return to Original Game</Label>
      </button>
    </>
  )}
</div>

  <MoveHistory
  startFen={practiceFen}
  moves={live.notation}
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
  canEditSettings={canEditSettings}
  isAuthenticated={isAuthenticated}
  settingsStatus={settingsStatus}
  settingsError={settingsError}
  saveStatus={saveStatus}
  saveError={saveError}
  retrySettingsLoad={retrySettingsLoad}
  retrySettingsSave={retrySettingsSave}
  onReset={() => updateSettings(DEFAULT_SETTINGS)}
/>

</div>

  </div>
  );
}
