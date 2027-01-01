import assert from "node:assert/strict";
import {create,opened,respond} from "../server/rooms.js";
import {advanceVote,voteResponse} from "../server/vote.js";
import {Chess} from "chess.js";

assert.equal(create({mode:"vote",seconds:1}),null);
const room=create({mode:"vote",seconds:30});
const host=opened(room,"test");
const now=Date.now();
assert.equal(host.state.host,true);
assert.equal(host.invites.filter(Boolean).length,5);
assert.equal(respond(room,{token:"other"}),null);
assert.equal(respond(room,{token:host.token,action:{type:"start"}}).rejected,true);
const players=[host.token];
for(const token of host.invites.slice(1)) {
  const result=respond(room,{token});
  assert.equal(result.invites,undefined);
  players.push(result.token);
  assert.equal(respond(room,{token}),null);
}
const act=(i,action,t=now)=>voteResponse(room,{token:players[i],action},t);
const vote=(i,san,ply=0,t=now)=>act(i,{type:"vote",san,ply},t);
assert.equal(act(2,{type:"start"}).rejected,true);
assert.equal(act(0,{type:"start"}).state.deadline,now+30000);
assert.equal(vote(3,"e4").rejected,true);
assert.equal(vote(1,"e5").rejected,true);
vote(0,"d4");
vote(1,"d4");
vote(1,"e4");
assert.deepEqual(vote(2,"e4").state.totals,[["e4",2],["d4",1]]);
assert.deepEqual(act(3).state.totals,[]);
assert.equal(act(0,null,now+29999).state.ply,0);
const first=vote(0,"c4",0,now+30000);
assert.equal(first.rejected,true);
assert.deepEqual(first.state.moves,[{san:"e4",count:2}]);
assert.equal(new Chess(first.state.fen).get("e4").type,"p");
assert.equal(vote(3,"e5",0,now+31000).rejected,true);
vote(3,"e5",1,now+31000);
vote(4,"c5",1,now+31000);
advanceVote(room,now+60000);
assert.deepEqual(room.moves[1],{san:"c5",count:1});
advanceVote(room,now+90000);
assert.match(room.result,/black wins/);
assert.equal(room.deadline,null);
assert.equal(vote(0,"Nf3",2,now+91000).rejected,true);
room.until=now-1;
assert.equal(respond(room,{token:host.token}),null);
console.log("PASS single-use seats, private ballots, replacement, 2-1 move, exact deadline, stale votes, tie, no votes, expiry");

function play(line) {
  const match=create({mode:"vote",seconds:60});
  voteResponse(match,{token:match.invites[3]},now);
  voteResponse(match,{token:match.seats[0],action:{type:"start"}},now);
  line.forEach((san,ply)=>{
    const token=match.seats[ply%2?3:0];
    assert.equal(voteResponse(match,{token,action:{type:"vote",ply,san}},now+ply*60000).rejected,false);
    advanceVote(match,now+(ply+1)*60000);
  });
  return match.result;
}
assert.match(play(["f3","e5","g4","Qh4#"]),/black wins/);
assert.equal(play(["Nf3","Nf6","Ng1","Ng8","Nf3","Nf6","Ng1","Ng8"]),"Draw");
console.log("PASS checkmate and repetition");
