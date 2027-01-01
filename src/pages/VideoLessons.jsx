import {useRef,useState} from "react";
import {Link,useSearchParams} from "react-router-dom";
import {videoLessons} from "../utils/videoLessons";
import "./VideoLessons.css";

function Film({lesson}) {
  const video=useRef(null);
  const [step,setStep]=useState(0);
  const [failed,setFailed]=useState(false);
  const source="/lessons/"+lesson.id;
  return <article>
    <h2>{lesson.title}</h2>
    <video ref={video} controls playsInline preload="metadata" aria-label={lesson.title}
      poster={source+".jpg"} src={source+".webm"} onError={()=>setFailed(true)}
      onTimeUpdate={e=>setStep(Math.min(lesson.steps.length-1,Math.floor(e.currentTarget.currentTime/5)))}/>
    {failed && <p role="alert">Video unavailable. Read the moves below or try the practice board.</p>}
    <div className="film-actions">
      <span>20 seconds · Silent video</span>
      <Link to={"/learn?view=practice&drill="+lesson.id}>Practice this position →</Link>
    </div>
    <h3>Move by move</h3>
    {lesson.steps.map(([san,caption],i)=><button key={i} type="button" disabled={failed}
      aria-current={step===i?"step":undefined} onClick={()=>{
        video.current.currentTime=i*5;
        setStep(i);
      }}>
      <span>0:{String(i*5).padStart(2,"0")}</span>
      <span><strong>{["Position","1. ","1… ","2. "][i]}{san}</strong> {caption}</span>
    </button>)}
  </article>;
}

export default function VideoLessons() {
  const [params]=useSearchParams();
  const lesson=videoLessons.find(item=>item.id===params.get("drill"))||videoLessons[0];
  return <section className="lesson-films" aria-label="Video lessons">
    <nav aria-label="Endgame videos">
      {videoLessons.map((item,i)=><Link key={item.id} to={"/learn?view=videos&drill="+item.id}
        aria-current={lesson===item?"page":undefined}><span>0{i+1}</span> {item.id}</Link>)}
    </nav>
    <Film key={lesson.id} lesson={lesson}/>
  </section>;
}
