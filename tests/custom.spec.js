import {test,expect} from "@playwright/test";
import {create,respond} from "../server/rooms.js";
import {initial,rules} from "../public/variants/customRules.js";

for (const rule of rules) {
  test(rule+" allows a friend to join and play from its initial position",()=>{
    const room=create({mode:"custom",rule,fen:initial(rule)});
    const action={from:12,to:28,revision:0};
    if (rule==="horde") Object.assign(action,{from:33,to:41});
    const token=room.white;
    expect(respond(room,{token,action})).toBeNull();
    const invite=room.invite;
    const black=respond(room,{token:invite});
    expect(black.state.rule).toBe(rule);
    expect(respond(room,{token:invite})).toBeNull();
    expect(respond(room,{token:black.token,action})).toBeNull();
    expect(respond(room,{token,action:{...action,to:99}})).toBeNull();
    expect(respond(room,{token,action})?.state.turn).toBe("black");
    expect(respond(room,{token:black.token,action:{from:52,to:36,revision:1}})?.state.revision).toBe(2);
  });
}

test("rejects unknown, malformed and completed setups",()=>{
  for(const [rule,fen] of [["bad",initial("standard")],["standard","bad"],["standard","8/8/8/8/8/8/8/8"],["kingofthehill","4k3/8/8/8/3K4/8/8/8"]]){
    expect(create({mode:"custom",rule,fen})).toBeNull();
  }
});

const sq=(page,name)=>page.locator('[data-square="'+name+'"]');
const click=(page,name)=>page.getByRole("button",{name,exact:true}).click();

test("Analysis editor passes its draft into Custom game",async({page})=>{
  await page.goto("/analysis");
  await click(page,"Edit position");
  await click(page,"Erase");
  await click(page,"a7 Black pawn");
  await click(page,"Custom game");
  await expect(sq(page,"a7")).toHaveAccessibleName("a7");
  await expect(sq(page,"b7")).toHaveAccessibleName("b7 black pawn");
});

test("phone editor, Black to move, one-use invitation, winning move and reload",async({page,browser})=>{
  await page.setViewportSize({width:320,height:700});
  await page.goto("/variants/index.html");
  await page.getByText("Custom game").click();
  await page.selectOption("#rule","kingofthehill");
  await click(page,"Clear");
  await click(page,"Invite a friend");
  await expect(page.locator("#error")).toContainText("invalid");
  await click(page,"Place white king");
  await sq(page,"e1").click();
  await click(page,"Place black king");
  await sq(page,"e6").click();
  await page.selectOption("#turn","black");
  await click(page,"Invite a friend");
  await expect(page.locator("#status")).toHaveText("Waiting for Black");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  const url=await page.locator("#link").inputValue();
  const friend=await browser.newPage();
  try {
    await friend.goto(url);
    await expect(friend.locator("#status")).toHaveText("Your turn");
    await expect(friend.locator("#rule")).toHaveValue("kingofthehill");
    await expect(friend.locator("#board button").first()).toHaveAttribute("data-square","h1");
    await sq(friend,"e6").click();
    await sq(friend,"d5").click();
    await expect(friend.locator("#status")).toHaveText("Black wins");
    await expect(page.locator("#status")).toHaveText("Black wins");
    await page.reload();
    await expect(page.locator("#status")).toHaveText("Black wins");
  } finally {await friend.close();}
});

test("custom Crazyhouse FEN supports a winning drop",async({page,browser})=>{
  await page.goto("/variants/custom.html");
  await page.selectOption("#rule","crazyhouse");
  await page.fill("#fen","7k/8/5K2/8/8/8/8/8[Q] w - - 0 1");
  await click(page,"Load FEN");
  await click(page,"Invite a friend");
  await expect(page.locator("#link")).toBeVisible();
  const friend=await browser.newPage();
  try {
    await friend.goto(await page.locator("#link").inputValue());
    await expect(page.locator("#status")).toHaveText("Your turn");
    await page.locator("#pocket button").click();
    await sq(page,"g7").click();
    await expect(friend.locator("#status")).toHaveText("White wins");
  } finally {await friend.close();}
});
