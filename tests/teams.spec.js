import {test,expect} from "@playwright/test";
import {create,respond} from "../server/rooms.js";

for (const mode of ["four","bughouse"]) {
  test(mode+" requires four unique seats and checks turn, legality and revision",()=>{
    const room = create({mode});
    const token = room.seats[0];
    const invite = room.invites[1];
    const action = mode==="four" ? {from:21,to:49,revision:0} : {from:12,to:28,revision:0};
    expect(respond(room,{token,action})).toBeNull();
    for (const link of room.invites.slice(1)) {
      const result = respond(room,{token:link});
      expect(result.state.invites).toBeUndefined();
      expect(result.state.seats).toBeUndefined();
    }
    expect(respond(room,{token:invite})).toBeNull();
    expect(respond(room,{token:room.seats[1],action})).toBeNull();
    expect(respond(room,{token,action:{...action,to:99}})).toBeNull();
    expect(respond(room,{token,action:{...action,revision:1}})).toBeNull();
    expect(respond(room,{token,action})).toBeTruthy();
    expect(respond(room,{token,action})).toBeNull();
  });
}

async function game(page,browser,name,seats,play) {
  await page.setViewportSize({width:360,height:740});
  await page.goto("/variants/index.html");
  await expect(page.getByRole("navigation",{name:"Four players"})).toBeVisible();
  await page.getByRole("link",{name}).click();
  await page.getByText("Create game").click();
  const players=[page];
  try {
    const links=await Promise.all(seats.map(seat=>page.getByLabel(seat+" invitation").inputValue()));
    for (const url of links) {
      const guest=await browser.newPage();
      players.push(guest);
      await guest.goto(url);
      await expect(guest.locator("#room")).toBeVisible();
    }
    await expect(page.locator("#status")).toHaveText("Your turn");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    await play(players);
    for (const player of players) await expect(player.locator("#status")).toHaveText(name==="Bughouse" ? "A White & B Black win" : "Red & Yellow win");
  } finally { await Promise.all(players.slice(1).map(p=>p.close())); }
}

async function move(player,from,to) {
  await expect(player.locator("#status")).toContainText("Your turn");
  if (from==="pawn") await player.getByRole("button",{name:/pawn × 1/}).click();
  else await player.locator('[data-square="'+from+'"]').click();
  const target=player.locator('[data-square="'+to+'"]');
  await expect(target).toHaveClass(/target/);
  await target.click();
  await expect(player.locator("#status")).not.toContainText("Your turn");
}

test("four isolated players finish a team king capture",async({page,browser})=>{
  await game(page,browser,"Four-player Chess",["Blue","Yellow","Green"],async ([red,blue,yellow,green])=>{
    await expect(red.locator("#board button")).toHaveCount(160);
    await move(red,"h2","h4");
    await move(blue,"b5","d5");
    await move(yellow,"d13","d11");
    await move(green,"m7","k7");
    await move(red,"g1","n8");
  });
});

test("four isolated players transfer a pawn, drop it and finish both boards by mate",async({page,browser})=>{
  await game(page,browser,"Bughouse",["A Black","B White","B Black"],async ([a,b,c,d])=>{
    await move(a,"e2","e4");
    await move(b,"d7","d5");
    await move(a,"e4","d5");
    await expect(a.locator("#pocket")).toContainText("Empty");
    await move(c,"f2","f3");
    await move(d,"pawn","a5");
    await expect(d.locator("#pocket")).toContainText("Empty");
    await move(c,"g2","g4");
    await move(d,"e7","e5");
    await move(c,"a2","a3");
    await move(d,"d8","h4");
  });
});
