import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { supabase } from "../utils/supabase";
import "./ForumPage.css";

export default function ForumPage() {
  const {authReady,userId} = useSettings();
  return <section className="page-content forums">
    <Link to="/community">← Community</Link>
    <h1>Chess forums</h1>
    {authReady && <Discussion key={userId || "guest"} signedIn={!!userId} />}
  </section>;
}

function Discussion({signedIn}) {
  const [params, navigate] = useSearchParams();
  const queue = params.has("reports");
  const topic = queue ? null : params.get("topic");
  const page = Math.min(100000,Math.max(0,Math.floor(Number(params.get("page")) || 0)));
  const [response,setResponse] = useState(null);
  const [form,show] = useState("");
  const [busy,lock] = useState(false);
  const [message,notify] = useState("");
  const [version,refresh] = useState(0);
  const requestKey = JSON.stringify([topic,queue,page,version]);
  const data = response?.key===requestKey ? response.data : null;
  const base = queue ? {reports:"1"} : topic ? {topic} : {};
  useEffect(()=>{
    const controller = new AbortController();
    async function read() {
      try {
        const result = await supabase.rpc("forum_read",{p_topic:topic,p_queue:queue,p_page:page}).abortSignal(controller.signal);
        if (result.error || !Array.isArray(result.data?.items)) throw Error();
        if (!controller.signal.aborted) {
          show("");
          setResponse({key:requestKey,data:result.data});
        }
      } catch {
        if (!controller.signal.aborted) setResponse({key:requestKey,data:false});
      }
    }
    read();
    return ()=>controller.abort();
  },[topic,queue,page,requestKey]);

  async function write(event,action,id=null) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    lock(true);
    notify("");
    try {
      const result = await supabase.rpc("forum_write",{
        p_action:action,p_id:id,p_title:fields.get("title")?.trim() ?? null,p_body:fields.get("body")?.trim() ?? null,
      });
      if (result.error) throw result.error;
      if (action==="topic") navigate({topic:result.data});
      if (action==="remove" && id===topic) navigate({});
      notify({topic:"Topic posted.",reply:"Reply posted.",remove:"Post removed.",dismiss:"Reports dismissed.",report:"Report sent to moderators."}[action]);
      refresh(n=>n+1);
    } catch (err) {
      notify(err.code==="P0001" ? err.message : "Could not save. Check your connection and try again.");
    } finally {lock(false);}
  }

  const compose = topic ? "reply" : "topic";
  return <>
    <nav>
      <button onClick={()=>{navigate({});notify("");}}>All topics</button>
      {data?.moderator && <button onClick={()=>{navigate({reports:"1"});notify("");}}>Reports</button>}
      <button onClick={()=>{refresh(n=>n+1);notify("");}}>Refresh</button>
      {signedIn && data && !queue && <button className="primary" onClick={()=>show(compose)}>{topic?"Reply":"New topic"}</button>}
    </nav>
    {!signedIn && <p><Link to="/profile">Sign in</Link> to post, reply or report a post.</p>}
    {message && <p role="status">{message}</p>}
    {data===null ? <p>Loading discussions…</p> : !data ? <p role="alert">This discussion is unavailable. Try refreshing or return to all topics.</p> :
      <>
        <h2>{queue?"Reported posts":data.heading || "Latest topics"}</h2>
        {form===compose && <form onSubmit={e=>write(e,compose,topic)}>
          {!topic && <label>Topic title<input required minLength={3} maxLength={120} name="title" /></label>}
          <label>Message<textarea required name="body" rows={4} maxLength={3000} /></label>
          <button className="primary" disabled={busy}>{topic?"Post reply":"Post topic"}</button>
          <button type="button" onClick={()=>show("")}>Cancel</button>
        </form>}
        {!data.items.length && <p>{queue?"No open reports.":page?"No more posts.":"No topics yet. Start a discussion about a move, opening or game."}</p>}
        {data.items.slice(0,20).map(post=><article key={post.id}>
          {(!topic || queue) && <h3><Link to={"?topic="+(post.topic || post.id)} onClick={()=>notify("")}>{post.title || "View original discussion"}</Link></h3>}
          <small>{post.name} · {new Date(post.posted).toLocaleString()}</small>
          <p>{post.body}</p>
          {post.reasons && <strong>Reported for {post.reasons}</strong>}
          {!topic && !queue && <Link to={"?topic="+post.id}>{post.replies} {post.replies===1?"reply":"replies"} · Open topic</Link>}
          <div>
            {signedIn && !post.mine && !queue && <button disabled={post.reported} onClick={()=>show("report"+post.id)}>{post.reported?"Reported":"Report"}</button>}
            {data.moderator && <button onClick={()=>show("remove"+post.id)}>Remove</button>}
            {queue && <form onSubmit={e=>write(e,"dismiss",post.id)}><button disabled={busy}>Dismiss reports</button></form>}
          </div>
          {form==="report"+post.id && <form onSubmit={e=>write(e,"report",post.id)}>
            <label>Reason<select name="body"><option>Spam</option><option>Abuse</option><option>Other</option></select></label>
            <button disabled={busy}>Send report</button><button type="button" onClick={()=>show("")}>Cancel</button>
          </form>}
          {form==="remove"+post.id && <form onSubmit={e=>write(e,"remove",post.id)}>
            <p>{post.topic?"Hide this reply?":"Hide this topic and all its replies?"}</p>
            <button disabled={busy}>Confirm removal</button><button type="button" onClick={()=>show("")}>Cancel</button>
          </form>}
        </article>)}
        <nav>
          {page>0 && <button onClick={()=>navigate({...base,page:page-1})}>Previous</button>}
          {data.items.length>20 && <button onClick={()=>navigate({...base,page:page+1})}>Next</button>}
        </nav>
      </>}
  </>;
}
