import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { collectionError, manage, readCollection } from "../utils/collections";
import { Replay } from "./HistoryPage";
import { Practice } from "./PuzzlePage";
import "../components/Library.css";

function titleFor(item) {
  if (!item.data) return "Item unavailable";
  if (item.kind === "master") return item.data.white + " vs " + item.data.black;
  if (item.kind === "puzzle") return "Puzzle #" + item.data.id + " · " + item.data.rating;
  return "Online game · " + item.data.result + " · " + item.data.move_number + " half-moves";
}

function Viewer({ item, close }) {
  const [checking, setChecking] = useState(false);
  const [round, setRound] = useState(0);
  return <>
    <button className="lib-button" onClick={close}>Back to collection</button>
    {item.kind === "puzzle" ? <div className="pz">
      <h2>Unrated practice</h2>
      <Practice key={round} account={null} puzzle={{ ...item.data, review: true }}
        setChecking={setChecking} onSolve={() => {}} inLibrary />
      <button className="pz-next" disabled={checking} onClick={() => setRound(round + 1)}>Try again</button>
    </div> : <div className="gh-page">
      <Replay game={item.kind === "master" ? item.data : {
        ...item.data, id: item.id, white: "White", black: "Black", date: "Online game",
      }} inLibrary />
    </div>}
  </>;
}

function Library({ actor, id, token }) {
  const navigate = useNavigate();
  const [data, setData] = useState();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [revision, refresh] = useState(0);
  const [selected, select] = useState(null);
  const listing = !id && !token;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const request = listing ? manage(actor, "list") : readCollection(id, token, signal);
    request.then(value => {
      if (!signal.aborted) setData(value);
    }).catch(() => {
      if (!signal.aborted) setError("Could not load this library. Try again.");
    });
    return () => controller.abort();
  }, [actor, id, token, listing, revision]);

  async function change(action, value) {
    if (busy || token) return;
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const result = await manage(actor, action, id, value);
      if (action === "create") navigate("/library/" + result.id);
      else if (action === "delete") navigate("/library", { replace: true });
      else {
        setData(undefined);
        refresh(n => n + 1);
      }
    } catch (err) { setError(collectionError(err)); }
    finally { setBusy(false); }
  }

  if (selected) return <Viewer item={selected} close={() => select(null)} />;
  const url = data?.token ? window.location.origin + "/library#share=" + data.token : "";
  return <>
    {!listing && <Link to="/library">← My library</Link>}
    <h1>{listing ? "My library" : data?.title || "Collection"}</h1>
    {error && <p role="alert">{error} {data === undefined &&
      <button className="lib-button" onClick={() => { setError(""); refresh(n => n + 1); }}>Retry</button>}</p>}
    {data === undefined && !error && <p role="status">Loading library…</p>}
    {data === null && <p role="alert">Collection unavailable. The link may have been revoked.</p>}
    {listing && data && <>
      <p>Save games and puzzles in private collections. Share only the ones you choose.</p>
      <div className="lib-tools"><Link to="/archive">Game archive</Link><Link to="/puzzles">Puzzles</Link></div>
      <form className="lib-tools" onSubmit={e => { e.preventDefault(); change("create", name.trim()); }}>
        <input placeholder="Collection name" aria-label="Collection name" maxLength={60}
          required value={name} onChange={e => setName(e.target.value)} />
        <button className="lib-button gold" disabled={busy || !name.trim()}>Create private collection</button>
      </form>
      {data.map(row => <Link className="lib-row" key={row.id} to={"/library/" + row.id}>
        <strong>{row.title}</strong><span>{row.shared ? "Shared" : "Private"} · {row.count} items</span>
      </Link>)}
    </>}
    {!listing && data && <>
      {token ? <p>Shared collection · Read only</p> : <>
        <p>{url ? "Shared · Anyone with the link can view this collection, including future additions." :
          "Private · Only you can open this collection."}</p>
        <div className="lib-tools">
          {!url ? <button className="lib-button gold" disabled={busy} onClick={() => {
            if (window.confirm("Anyone with the link will see this collection's title, games, puzzles and future additions. Create a read-only link?")) change("share");
          }}>Create share link</button> : <>
            <input aria-label="Share link" value={url} readOnly onFocus={e => e.target.select()} />
            <button className="lib-button gold" onClick={async () => {
              try { await navigator.clipboard.writeText(url); setCopied(true); setError(""); }
              catch { setError("Select the link and copy it manually."); }
            }}>{copied ? "Copied" : "Copy link"}</button>
            <button className="lib-button" disabled={busy} onClick={() => change("private")}>Revoke link</button>
          </>}
          <button className="lib-button" disabled={busy} onClick={() => {
            const title = window.prompt("Collection name", data.title)?.trim();
            if (title && title !== data.title) change("rename", title);
          }}>Rename</button>
          <button className="lib-button" disabled={busy} onClick={() => {
            if (window.confirm("Delete this collection and its link? Original games and puzzles will remain.")) change("delete");
          }}>Delete collection</button>
        </div>
      </>}
      {!data.items.length && <p>No items yet.{!token && <> Use Save to library in the <Link to="/archive">game archive</Link> or on a <Link to="/puzzles">puzzle</Link>.</>}</p>}
      {data.items.map(item => <div className="lib-row" key={item.id}>
        <button className="lib-open" disabled={!item.data || busy} onClick={() => select(item)}>
          <strong>{titleFor(item)}</strong>
          <small>{item.kind === "puzzle" ? "Practice" : "Replay game"} →</small>
        </button>
        {!token && <button className="lib-button" disabled={busy} onClick={() => {
          if (window.confirm("Remove this item from the collection?")) change("remove", item.id);
        }}>Remove</button>}
      </div>)}
    </>}
  </>;
}

export default function LibraryPage() {
  const { authReady, userId } = useSettings();
  const { collectionId } = useParams();
  const { hash } = useLocation();
  const token = new URLSearchParams(hash.slice(1)).get("share");
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
  const invalid = (token !== null && (!uuid.test(token) || collectionId)) ||
    (collectionId && !uuid.test(collectionId));
  return <section className="page-content library">
    {invalid ? <p role="alert">Invalid collection link.</p> :
      !authReady ? <p>Checking account…</p> :
      !token && !userId ? <><h1>My library</h1><p>Sign in to save games and puzzles.</p></> :
      <Library key={[userId, collectionId, token].join(":")} actor={userId} id={collectionId || null} token={token} />}
  </section>;
}
