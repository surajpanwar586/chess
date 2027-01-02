import {useEffect,useState} from "react";
import {useSettings} from "../context/useSettings";

export function useTestPass() {
  const {userId,authReady}=useSettings();
  const key="chess-test-pass:"+(userId||"guest");
  const [value,set]=useState(null);
  const [busy,wait]=useState(false);
  const [error,warn]=useState("");
  useEffect(()=>{
    if(!import.meta.env.DEV || !authReady) return;
    const controller=new AbortController();
    const init=()=>request("init",controller.signal);
    init();
    window.addEventListener("focus",init);
    return ()=>{controller.abort();window.removeEventListener("focus",init);};
    async function request(action,signal){
      try{
        const pass=await payment(key,action,signal);
        if(!signal.aborted){set({key,pass});warn("");}
      }catch{if(!signal.aborted)warn("Test membership unavailable. Reload to retry.");}
    }
  },[key,authReady]);
  const pass=value?.key===key?value.pass:null;
  useEffect(()=>{
    if(!pass?.until) return;
    const timer=setInterval(()=>{
      if(Date.now()>=pass.until) set(current=>current?.pass===pass?
        {key,pass:{...pass,status:"expired",bonus:null,until:null}}:current);
    },1000);
    return ()=>clearInterval(timer);
  },[pass,key]);
  async function act(action) {
    if(busy || !pass) return;
    wait(true);
    warn("");
    try {set({key,pass:await payment(key,action)});}
    catch {warn("Could not confirm the test transaction. Refresh before retrying.");}
    finally {wait(false);}
  }
  return {pass,busy,error,act};
}

async function payment(key,action,signal) {
  const response=await fetch("/api/test-membership",{method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({action,token:sessionStorage.getItem(key),accepted:action==="checkout"}),signal});
  if(!response.ok) throw Error();
  const data=await response.json();
  if(!data.token) throw Error();
  sessionStorage.setItem(key,data.token);
  return data;
}
