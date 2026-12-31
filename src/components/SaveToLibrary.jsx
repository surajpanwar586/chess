import { useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { manage, collectionError } from "../utils/collections";
import "./Library.css";

export default function SaveToLibrary({ kind, source }) {
  const { userId } = useSettings();
  if (!userId || !source) return null;
  return <Picker key={[userId, kind, source].join(":")} {...{ userId, kind, source }} />;
}

function Picker({ userId, kind, source }) {
  const [rows, setRows] = useState(null);
  const [choice, setChoice] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function run(task) {
    setBusy(true);
    setNotice("");
    setError("");
    try { await task(); }
    catch (err) { setError(collectionError(err)); }
    finally { setBusy(false); }
  }

  function open() {
    run(async () => {
      const list = await manage(userId, "list");
      setRows(list);
      setChoice(list[0]?.id || "");
      setName("");
    });
  }

  function save(event) {
    event.preventDefault();
    if (busy) return;
    run(async () => {
      let target = rows.find(row => row.id === choice);
      if (!target) {
        target = await manage(userId, "create", null, name.trim());
        setRows([target, ...rows]);
        setChoice(target.id);
      }
      await manage(userId, "add", target.id, source, kind);
      setNotice("Saved to " + target.title);
      setRows(null);
    });
  }

  return <div className="library-save">
    {!rows ? <button disabled={busy} onClick={open}>Save to library</button> :
      <form onSubmit={save}>
        <select aria-label="Choose collection" disabled={busy} value={choice} onChange={e => setChoice(e.target.value)}>
          {rows.map(row => <option value={row.id} key={row.id}>{row.title} · {row.shared ? "Shared" : "Private"}</option>)}
          <option value="">New private collection</option>
        </select>
        {!choice && <input required maxLength={60} disabled={busy} placeholder="Collection name"
          aria-label="Collection name" value={name} onChange={e => setName(e.target.value)} />}
        {rows.find(row => row.id === choice)?.shared && <small>Anyone with the link can see this item.</small>}
        <button disabled={busy || (!choice && !name.trim())}>Save</button>
        <button type="button" disabled={busy} onClick={() => { setRows(null); setError(""); }}>Cancel</button>
      </form>}
    {notice && <span role="status">{notice} · <Link to="/library">Open library</Link></span>}
    {error && <span role="alert">{error}</span>}
  </div>;
}
