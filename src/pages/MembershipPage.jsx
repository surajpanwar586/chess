import {useState} from "react";
import {Link} from "react-router-dom";
import {Chessboard} from "react-chessboard";
import {useTestPass} from "../utils/useTestPass";
import "./ArenaPage.css";

function Bonus({bonus}) {
  const [show,reveal]=useState(false);
  return <section className="arena-card">
    <h2>Plus lesson · The knight fork</h2>
    <p>White to move. Can you attack the king and rook together?</p>
    <div className="bonus-board" inert><Chessboard options={{id:"bonus-fork",position:bonus.fen,
      allowDragging:false,allowDrawingArrows:false,squareStyles:show?{c7:{backgroundColor:"#ffda81"}}:{}}}/></div>
    <button onClick={()=>reveal(!show)}>{show?"Hide answer":"Show answer"}</button>
    {show && <p><b>{bonus.answer}</b> The knight checks the king on e8 and attacks the rook on a6. After the king moves, take the rook.</p>}
  </section>;
}

function Checkout() {
  const {pass,busy,error,act}=useTestPass();
  const [accepted,check]=useState(false);
  const local=pass?.provider==="Local simulator";
  return <>
    <article className="arena-card">
      <div className="arena-row"><h2>Chess Plus</h2><b>₹99 · 30 days</b></div>
      <p>Test price only. Hide the Home promotion and unlock a knight fork lesson.</p>
      <p><strong>{pass?.provider || "Test checkout"}</strong> · No real money or automatic renewal. This preview is limited to this tab and resets when the development server restarts.</p>
      <details>
        <summary>Test terms and refunds</summary>
        <p>Use test details only. A successful test gives one 30-day pass. A full test refund removes Plus access immediately after verification. All existing chess features stay free.</p>
        <p>{local?"Use Refund test payment below while the pass is active.":"For Razorpay tests, issue a full refund in the test dashboard, then verify the status here."}</p>
        <Link to="/terms">Site terms</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/contact">Contact</Link>
      </details>
      {error && <p role="alert">{error}</p>}
      {pass && <div className="pass-actions">
        {pass.status==="paid"?<>
          <p role="status">Plus active until {new Date(pass.until).toLocaleDateString()}</p>
          {local?<button disabled={busy} onClick={()=>act("refund")}>Refund test payment</button>:
            <button disabled={busy} onClick={()=>act("verify")}>Verify payment status</button>}
        </>:pass.status==="pending"?<>
          <p role="status">Test payment pending</p>
          {local?<div className="arena-row">
            <button disabled={busy} onClick={()=>act("approve")}>Simulate success</button>
            <button disabled={busy} onClick={()=>act("decline")}>Simulate decline</button>
          </div>:<>
            <a href={pass.url} target="_blank" rel="noreferrer">Open Razorpay test checkout ↗</a>
            <p>Return here after completing the test.</p>
            <button disabled={busy} onClick={()=>act("verify")}>Verify test payment</button>
          </>}
        </>:<>
          {pass.status==="refunded" && <p role="status">Test payment refunded. Free plan restored.</p>}
          {pass.status==="failed" && <p role="status">Test payment failed. No pass activated.</p>}
          {pass.status==="expired" && <p role="status">Test pass expired.</p>}
          <label className="pass-confirm"><input type="checkbox" checked={accepted} onChange={e=>check(e.target.checked)}/> I agree to the test terms and refund policy.</label>
          <button disabled={busy||!accepted} onClick={()=>{check(false);act("checkout");}}>Start test checkout</button>
        </>}
      </div>}
    </article>
    {pass?.status==="paid" && <Bonus bonus={pass.bonus}/>}
  </>;
}

export default function MembershipPage(){
  return <section className="page-content arena66 membership">
    <Link to="/">← Home</Link>
    <h1>Membership</h1>
    <article className="arena-card">
      <div className="arena-row"><h2>Free</h2><b>₹0</b></div>
      <p>Play games, solve puzzles, study lessons and analyze positions.</p>
    </article>
    {import.meta.env.DEV?<Checkout/>:<p>Paid memberships are not available yet. There is no charge to play.</p>}
  </section>;
}
