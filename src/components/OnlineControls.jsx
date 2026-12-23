import { Link } from "react-router-dom";

export default function OnlineControls({ game, userId, disabled, onAction }) {
  const waiting = game.status === "waiting";
  const ended = ["finished", "aborted"].includes(game.status);
  const kind = ended ? "rematch" : "draw";
  const sender = ended ? game.rematch_offered_by : game.draw_offered_by;

  if (game.rematch_game_id) {
    return (
      <Link className="friend-link" to={"/play/online/" + game.rematch_game_id}>
        View next game →
      </Link>
    );
  }
  if (ended && (!game.white_id || !game.black_id)) {
    return <Link className="friend-link" to="/play/online">New Game</Link>;
  }

  function button(action, label, style = "") {
    return (
      <button type="button" className={style} disabled={disabled}
        onClick={() => onAction(action)}>
        {label}
      </button>
    );
  }

  return (
    <div className="online-actions" role="group" aria-label="Game controls">
      {!waiting && (
        !sender ? button("offer_" + kind, ended ? "Offer Rematch" : "Offer Draw")
          : sender === userId ? (
            <p role="status">{ended ? "Rematch requested." : "Draw offered."} Waiting for a reply.</p>
          ) : (
            <>
              <p role="status">{ended ? "Your opponent wants a rematch." : "Your opponent offers a draw."}</p>
              {button("accept_" + kind, ended ? "Accept Rematch" : "Accept Draw")}
              {button("decline_" + kind, ended ? "Decline Rematch" : "Decline Draw", "secondary")}
            </>
          )
      )}
      {!ended && game.move_number === 0 && button("abort", "Abort Game", "secondary")}
      {game.status === "active" && button("resign", "Resign", "resign")}
    </div>
  );
}
