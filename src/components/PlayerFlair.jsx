import { useState } from "react";
import { supabase } from "../utils/supabase";
import "./PlayerFlair.css";

const artwork = {
  comet: ["Comet","#ffb769","M3 4l9 3-5 4zM5 13l4 1 1 5zM11 12a5 5 0 1 1 9 4 5 5 0 1 1-9-4Z"],
  fort: ["Fort","#90cdfc","M5 4h3v3h3V4h2v3h3V4h3v6l-2 2v6h2v2H5v-2h2v-6l-2-2zM11 13v5h2v-5z"],
  bloom: ["Bloom","#f6a9c6","M12 20Q2 18 3 8l5 3q0-5 4-8 4 3 4 8l5-3q1 10-9 12Z"],
  summit: ["Summit","#69dfc9","M2 19l7-14 4 8 3-6 6 12zM7 12l2-1 2 1-2-4z"],
  spark: ["Spark","#ffda76","M14 2L4 14h7l-1 8 10-13h-7z"],
  orbit: ["Orbit","#c8abff","M6 14a7 7 0 0 1 13-5L6 14Zm12-1a7 7 0 0 1-12 4zm-16 3 20-9v2L2 18z"],
};

export function PlayerFlair({ value }) {
  const icon = artwork[value];
  if (!icon) return null;
  return <svg className="player-flair" role="img" aria-label={icon[0]+" flair"} viewBox="0 0 24 24">
    <title>{icon[0]}</title><path fill={icon[1]} fillRule="evenodd" d={icon[2]}/>
  </svg>;
}

export function FlairPicker({profile,onChange}) {
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  async function save(value) {
    setBusy(true);
    try {
      const {error}=await supabase.rpc("set_player_flair",{p_player:profile.id,p_flair:value});
      if (error) throw error;
      onChange(current=>current?.id===profile.id ? {...current,flair:value} : current);
      setNotice(value ? "Flair saved." : "Flair removed.");
    } catch { setNotice("Could not save flair. Try again."); }
    finally { setBusy(false); }
  }
  return <section className="profile-card flair-picker">
    <h2 className="profile-section-title">Player flair</h2>
    {!profile.username ? <p>Save a username to choose your flair.</p> : <>
      <p>Choose an icon to show beside your name in online game chat.</p>
      <div>{[null,...Object.keys(artwork)].map(key=>
        <button key={key || "none"} type="button" disabled={busy}
          aria-pressed={(profile.flair ?? null)===key} onClick={()=>save(key)}>
          <span aria-hidden="true"><PlayerFlair value={key}/></span>{key ? artwork[key][0] : "None"}
        </button>)}</div>
      {notice && <small role="status">{notice}</small>}
    </>}
  </section>;
}
