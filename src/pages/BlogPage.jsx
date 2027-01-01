import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSettings } from "../context/useSettings";
import { boardThemes } from "../utils/boardThemes";
import { checkPosition, parseStudy } from "../utils/positionTools";
import { supabase } from "../utils/supabase";
import "./BlogPage.css";

const path = "/community/blogs";
const empty = () => ({text:"",position:""});
const pieceNames = {p:"pawn",k:"king",q:"queen",b:"bishop",n:"knight",r:"rook"};

function Diagram({fen, preview}) {
  const {settings} = useSettings();
  const theme = boardThemes[settings?.boardTheme] || boardThemes.green;
  let game;
  try { game = checkPosition(fen); }
  catch { return <p>Diagram unavailable.</p>; }
  return <figure>
    <div className="blog-board" role="group" aria-label="Chess diagram">
      {game.board().flat().map((piece,i)=>{
        const dark = (i + Math.floor(i/8))%2;
        const code = piece && piece.color + piece.type.toUpperCase();
        return <span key={i} style={{background:dark ? theme.dark : theme.light}}>
          {piece && <img src={"/pieces/"+(settings?.pieceTheme || "cburnett")+"/"+code+".svg"}
            alt={(piece.color==="w" ? "White " : "Black ")+pieceNames[piece.type]+" on "+piece.square} />}
        </span>;
      })}
    </div>
    <figcaption>{game.turn()==="w" ? "White" : "Black"} to move
      {!preview && <Link to="/analysis" state={{fen}}>Open in Analysis →</Link>}
    </figcaption>
  </figure>;
}

function Article({post,preview=false}) {
  return <article>
    <h2>{post.title}</h2>
    {!preview && <small>{post.name} · {new Date(post.published).toLocaleDateString()}</small>}
    {post.sections.map(({text,fen},i)=><section key={i}>
      <p>{text}</p>{fen && <Diagram fen={fen} preview={preview} />}
    </section>)}
  </article>;
}

function Editor({navigate}) {
  const [title,setTitle]=useState("");
  const [parts,setParts]=useState([empty()]);
  const [preview,setPreview]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  function change(index,patch) {
    setParts(parts.map((part,i)=>i===index ? {...part,...patch} : part));
  }
  function review(event) {
    event.preventDefault();
    setError("");
    try {
      if (title.trim().length<3) throw Error("Enter at least three characters for the title.");
      const sections=parts.map((part,i)=>{
        const text=part.text.trim();
        if (!text) throw Error("Write the text for section "+(i+1)+".");
        if (!part.position.trim()) return {text};
        try {
          const study=parseStudy(part.position);
          const fen=study.moves.at(-1)?.after || study.start;
          return {text,fen:checkPosition(fen).fen()};
        } catch { throw Error("Check the moves or FEN in section "+(i+1)+"."); }
      });
      setPreview({title:title.trim(),sections});
    } catch (err) { setError(err.message); }
  }
  async function publish() {
    setBusy(true);
    try {
      const {data,error}=await supabase.rpc("blog_publish",{p_title:preview.title,p_sections:preview.sections});
      if (error || !data) throw error;
      navigate({post:data},{replace:true});
    } catch (err) {
      setError(err?.code==="P0001" ? err.message : "Could not publish. Your text is still here.");
    } finally { setBusy(false); }
  }
  return <>
    {preview ? <>
      <p>Preview · Anyone can read this post once you publish it.</p>
      <Article post={preview} preview />
      <nav><button disabled={busy} onClick={()=>{setPreview(null);setError("");}}>Keep editing</button>
        <button disabled={busy} className="primary" onClick={publish}>Publish post</button></nav>
    </> : <form onSubmit={review}>
      <label>Title<input value={title} maxLength={120} required onChange={e=>setTitle(e.target.value)} /></label>
      <p>Each diagram shows the final position of the moves you enter, or the position from a FEN.</p>
      {parts.map((part,i)=><fieldset key={i}>
        <legend>Section {i+1}</legend>
        <label>Text<textarea required rows={5} maxLength={4000} value={part.text} onChange={e=>change(i,{text:e.target.value})}/></label>
        <label>Diagram moves or FEN (optional)<textarea rows={2} maxLength={5000} spellCheck={false}
          placeholder="1. e4 e5 2. Nf3 Nc6" value={part.position} onChange={e=>change(i,{position:e.target.value})}/></label>
        {parts.length>1 && <button type="button" onClick={()=>setParts(parts.filter((_,j)=>j!==i))}>Remove section</button>}
      </fieldset>)}
      <nav>{parts.length<8 && <button type="button" onClick={()=>setParts([...parts,empty()])}>Add section</button>}
        <button className="primary">Preview</button></nav>
    </form>}
    {error && <p role="alert">{error}</p>}
  </>;
}

function Reader({id,page,navigate}) {
  const [posts,setPosts]=useState(null);
  const [confirm,setConfirm]=useState(false);
  const [error,setError]=useState("");
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    async function read() {
      try {
        const result=await supabase.rpc("blog_read",{p_id:id,p_page:page}).abortSignal(controller.signal);
        if (result.error || !Array.isArray(result.data)) throw Error();
        if (!controller.signal.aborted) setPosts(result.data);
      } catch { if (!controller.signal.aborted) setPosts(false); }
    }
    read();
    return ()=>controller.abort();
  },[id,page,attempt]);
  async function remove() {
    try {
      const result=await supabase.rpc("blog_remove",{p_id:id});
      if (result.error) throw Error();
      navigate({},{replace:true});
    } catch { setError("Could not remove this post."); }
  }
  if (posts===null) return <p>Loading posts…</p>;
  if (!posts) return <p role="alert">Could not load posts. <button onClick={()=>retry(n=>n+1)}>Retry</button></p>;
  if (id) return !posts.length ? <p>Post unavailable.</p> : <>
    <Article post={posts[0]} />
    {posts[0].removable && <nav>{confirm ? <>
      <button onClick={remove}>Confirm removal</button><button onClick={()=>setConfirm(false)}>Cancel</button>
    </> : <button onClick={()=>setConfirm(true)}>Remove post</button>}</nav>}
    {error && <p role="alert">{error}</p>}
  </>;
  return <>
    {!posts.length && <p>{page ? "No more posts." : "No posts yet. Share a game, opening or endgame idea."}</p>}
    {posts.slice(0,10).map(post=><article key={post.id}>
      <h2><Link to={"?post="+post.id}>{post.title}</Link></h2>
      <small>{post.name} · {new Date(post.published).toLocaleDateString()}</small>
      <p>{post.excerpt}</p>
    </article>)}
    <nav>
      {page>0 && <button onClick={()=>navigate({page:page-1})}>Previous</button>}
      {posts.length>10 && <button onClick={()=>navigate({page:page+1})}>Next</button>}
    </nav>
  </>;
}

export default function BlogPage() {
  const {authReady,userId}=useSettings();
  const [params,navigate]=useSearchParams();
  const id=params.get("post") || null;
  const page=id ? 0 : Math.min(10000,Math.max(0,Math.floor(Number(params.get("page"))||0)));
  const writing=params.has("write") && !!userId;
  return <section className="page-content blogs">
    <Link to="/community">← Community</Link>
    <h1>Chess blogs</h1>
    <nav>
      {(writing || id || page>0) && <Link to={path}>All posts</Link>}
      {authReady && !userId && <Link to="/profile">Sign in to write a post</Link>}
      {userId && !writing && <button className="primary" onClick={()=>navigate({write:1})}>Write a post</button>}
    </nav>
    {authReady && (writing ? <Editor key={userId} navigate={navigate}/> :
      <Reader key={JSON.stringify([userId,id,page])} id={id} page={page} navigate={navigate}/>)}
  </section>;
}
