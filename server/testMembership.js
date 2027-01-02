// Vite development only. No credentials or payment methods are accepted from the browser.
import {randomUUID} from "node:crypto";

const amount=9900;
const month=30*86400000;
export function testBilling({key,secret,fetcher=fetch,now=Date.now}={}) {
  const accounts=new Map();
  const provider=Boolean(key||secret);
  if(provider && (!/^rzp_test_[A-Za-z0-9]+$/.test(key||"") || !secret)) throw Error("Only Razorpay test keys are allowed");
  async function api(path,payload) {
    const response=await fetcher("https://api.razorpay.com/v1/"+path,{
      method:payload?"POST":"GET",redirect:"error",signal:AbortSignal.timeout(10000),
      headers:{"Content-Type":"application/json",Authorization:"Basic "+Buffer.from(key+":"+secret).toString("base64")},
      body:payload?JSON.stringify(payload):undefined
    });
    if(!response.ok) throw Error("Payment service unavailable");
    return response.json();
  }
  return async function billing({action,token,accepted}) {
    if(action==="init") {
      for(const [id,a] of accounts) if(a.updated<now()-month) accounts.delete(id);
      if(!accounts.has(token)) {
        token=randomUUID();
        accounts.set(token,{status:"free",updated:now()});
      }
    }
    const a=accounts.get(token);
    if(!a || a.pending) throw Error("Unknown or busy test session");
    a.pending=true;
    try {
      if(a.status==="paid" && a.until<=now()) a.status="expired";
      if(action==="checkout" && ["free","refunded","expired","failed"].includes(a.status) && accepted===true) {
        const reference=randomUUID();
        let url=null,link=null;
        if(provider) {
          const data=await api("payment_links",{reference_id:reference,description:"Chess Plus test pass",
            amount,currency:"INR",accept_partial:false,reminder_enable:false});
          const target=new URL(data.short_url);
          if(!/^plink_[a-zA-Z0-9]+$/.test(data.id) || target.protocol!=="https:" ||
            !["rzp.io","rzp.io.in","razorpay.com"].includes(target.hostname)) throw Error("Invalid payment link");
          url=target.href;
          link=data.id;
        }
        Object.assign(a,{status:"pending",reference,url,link,until:null});
      } else if(action==="verify" && provider && ["pending","paid"].includes(a.status)) {
        const data=await api("payment_links/"+a.link);
        if(data.id!==a.link || data.reference_id!==a.reference || data.amount!==amount || data.currency!=="INR")
          throw Error("Mismatched payment");
        if(["cancelled","expired"].includes(data.status)) a.status="failed";
        else if(data.status==="paid" && data.amount_paid===amount) {
          const id=data.payments?.[0]?.payment_id;
          if(!/^pay_[a-zA-Z0-9]+$/.test(id)) throw Error("Missing payment");
          const p=await api("payments/"+id);
          if(p.id!==id || p.amount!==amount || p.currency!=="INR") throw Error("Mismatched receipt");
          if(p.status==="refunded" || p.amount_refunded>0) a.status="refunded";
          else if(p.status==="captured" && p.captured===true && p.amount_refunded===0) {
            a.until??=now()+month;
            a.status="paid";
          } else throw Error("Payment not captured");
        }
      } else if(!provider && a.status==="pending" && ["approve","decline"].includes(action)) {
        a.status=action==="approve"?"paid":"failed";
        if(a.status==="paid") a.until=now()+month;
      } else if(!provider && action==="refund" && a.status==="paid") a.status="refunded";
      else if(action!=="init") throw Error("Invalid payment request");
      a.updated=now();
      return {token,provider:provider?"Razorpay test":"Local simulator",status:a.status,
        url:a.status==="pending"?a.url:null,until:a.status==="paid"?a.until:null,
        bonus:a.status==="paid"?{fen:"4k3/8/r7/3N4/4K3/8/8/8 w - - 0 1",answer:"Nc7+"}:null};
    } finally {a.pending=false;}
  };
}

export function localMembership(server) {
  const billing=testBilling({key:process.env.RAZORPAY_TEST_KEY_ID,secret:process.env.RAZORPAY_TEST_KEY_SECRET});
  server.middlewares.use("/api/test-membership",async(req,res)=>{
    res.setHeader("Content-Type","application/json");
    res.setHeader("Cache-Control","no-store");
    try {
      if(req.method!=="POST" || !req.headers["content-type"]?.startsWith("application/json") ||
        !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host) ||
        req.headers.origin!=="http://"+req.headers.host) throw Error("Local requests only");
      let raw="";
      for await(const part of req){raw+=part;if(raw.length>1024) throw Error("Invalid input");}
      res.end(JSON.stringify(await billing(JSON.parse(raw))));
    } catch {res.statusCode=400;res.end('{"error":"Could not confirm test payment"}');}
  });
}
