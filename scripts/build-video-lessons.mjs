// Run with Node, Playwright Chromium and an ffmpeg binary with MJPEG input and VP9 output.
import {chromium} from "playwright";
import {Chess} from "chess.js";
import {videoLessons} from "../src/utils/videoLessons.js";
import {mkdirSync,writeFileSync} from "node:fs";
import {spawnSync} from "node:child_process";

const dir="public/lessons";
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch();
try {
  const page=await browser.newPage();
  await page.route("**/*",route=>route.abort());
  for(const lesson of videoLessons.filter(l=>!process.argv[2]||l.id===process.argv[2])) {
    const chess=new Chess(lesson.fen);
    const scenes=lesson.steps.map(([san,caption,rank])=>{
      const pieces=chess.board().flat().filter(Boolean);
      const move=san?chess.move(san,{strict:true}):null;
      return {pieces,caption,rank,san,from:move?.from,to:move?.to,promotion:move?.promotion};
    });
    const images=await page.evaluate(scenes=>{
      const c=document.createElement("canvas");
      c.width=960;c.height=640;
      const ctx=c.getContext("2d");
      const gold="#ffd27a";
      function text(value,x,y,size,color="#f4f8ff",weight=600){
        ctx.fillStyle=color;ctx.font=weight+" "+size+"px Arial";ctx.fillText(value,x,y);
      }
      const shapes={
        k:"M29 2H35V9H42V15H35V21Q52 10 55 25Q57 34 45 43L46 50H18L19 43Q7 34 9 25Q12 10 29 21V15H22V9H29Z",
        q:"M8 16L21 28L20 10L32 25L44 10L43 28L56 16L46 45V50H18V45Z",
        r:"M12 8H21V16H28V8H36V16H43V8H52V24L45 30V44L49 50H15L19 44V30L12 24Z",
        p:"M26 28A11 11 0 1 1 38 28Q39 39 47 46V50H17V46Q25 39 26 28Z"
      };
      function piece(type,color,x,y){
        ctx.save();ctx.translate(x-32,y-32);
        ctx.lineJoin="round";ctx.lineWidth=2.4;
        ctx.fillStyle=color==="w"?"#fffef7":"#162538";
        ctx.strokeStyle=color==="w"?"#102138":"#f6e9ca";
        for(const path of [shapes[type],"M16 50H48L52 57H12Z"]){
          const p=new Path2D(path);ctx.fill(p);ctx.stroke(p);
        }
        ctx.restore();
      }
      function xy(square){return [68+(square.charCodeAt(0)-97)*70,75+(8-Number(square[1]))*70];}
      function frame(i,t) {
        const s=scenes[i];
        ctx.fillStyle="#0c192c";ctx.fillRect(0,0,960,640);
        for(let row=0;row<8;row++)for(let col=0;col<8;col++){
          const x=33+col*70,y=40+row*70;
          ctx.fillStyle=(row+col)%2?"#628473":"#eee9d6";ctx.fillRect(x,y,70,70);
          if(s.rank===8-row && t===1){ctx.fillStyle="#ffbe3566";ctx.fillRect(x,y,70,70);}
          if(!col)text(String(8-row),12,y+41,17,"#cbd9ed");
          if(!row)text("abcdefgh"[col],x+30,622,17,"#cbd9ed");
        }
        if(s.from)for(const square of [s.from,s.to]){
          const [x,y]=xy(square);ctx.strokeStyle="#efa92c";ctx.lineWidth=5;ctx.strokeRect(x-32,y-32,64,64);
        }
        for(const p of s.pieces){
          const [x,y]=xy(p.square);
          if(p.square!==s.from)piece(p.type,p.color,x,y);
          else {
            const [u,v]=xy(s.to);
            piece(t===1 && s.promotion || p.type,p.color,x+t*(u-x),y+t*(v-y));
          }
        }
        text("ENDGAME   /   0"+(i+1)+" OF 04",625,92,20,gold);
        text(i===2?"BLACK":"WHITE",625,162,22,"#b9cce3");
        text(s.san||"Your move",623,225,s.san?54:48,gold,700);
        let line="",y=295;
        ctx.font="600 28px Arial";
        for(const word of s.caption.split(" ")){
          if(ctx.measureText(line+word).width>303){text(line,625,y,28);line="";y+=37;}
          line+=word+" ";
        }
        text(line,625,y,28);
        for(let k=0;k<4;k++){ctx.fillStyle=k<=i?gold:"#344966";ctx.fillRect(625+76*k,535,66,6);}
        return c.toDataURL("image/jpeg",.94).split(",")[1];
      }
      return scenes.map((_,i)=>i===0?[frame(i,1)]:Array.from({length:10},(_,j)=>frame(i,(1-Math.cos(Math.PI*(j+1)/10))/2)));
    },scenes);
    const frames=[];
    for(const sequence of images){
      const section=sequence.map(data=>Buffer.from(data,"base64"));
      frames.push(...section,...Array(60-section.length).fill(section.at(-1)));
    }
    writeFileSync(dir+"/"+lesson.id+".jpg",frames[0]);
    const result=spawnSync(process.env.FFMPEG||"ffmpeg",["-hide_banner","-loglevel","error","-y","-f","image2pipe","-framerate","12","-c:v","mjpeg","-i","pipe:0","-an","-c:v","libvpx-vp9","-pix_fmt","yuv420p","-deadline","realtime","-cpu-used","6","-g","60","-b:v","550k",dir+"/"+lesson.id+".webm"],{input:Buffer.concat(frames),windowsHide:true});
    if(result.status!==0) throw Error(result.stderr?.toString()||result.error);
    console.log(lesson.id,frames.length,"frames");
  }
} finally {await browser.close();}
