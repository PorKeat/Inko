import assert from "node:assert/strict";
import { BASE_URL, count, waitToast, watch } from "./helpers.mjs";

export default async function collabFlow(browser) {
  const contextA = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const contextB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();
  const errors = [];
  const external = [];
  watch(pageA, errors, external);
  watch(pageB, errors, external);

  // A starts a blank board and opens a live session.
  await pageA.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await pageA.waitForSelector(".onboarding__card");
  await pageA.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageA.waitForTimeout(500);
  await pageA.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await pageA.waitForSelector(".onboarding__card", { state: "detached" });
  await pageA.getByRole("button", { name: "Rectangle", exact: true }).click();
  await pageA.mouse.move(500, 300);
  await pageA.mouse.down();
  await pageA.mouse.move(680, 420, { steps: 8 });
  await pageA.mouse.up();
  await pageA.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  const firstElement = await pageA.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { id: el.id, type: el.type, stroke: el.strokeColor };
  });

  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.getByLabel("Display name").fill("Alice");
  await pageA.getByRole("button", { name: "Start live session" }).click();
  await pageA.waitForSelector(".share-status.is-connected", { timeout: 10000 });
  await pageA.waitForTimeout(400);
  const inviteLink = await pageA.getByRole("textbox", { name: "Invite link" }).inputValue();
  assert.match(inviteLink, /\/app\?room=inko-[a-z0-9]+/);
  const roomCode = new URL(inviteLink).searchParams.get("room");
  assert.ok(roomCode);
  assert.equal(await pageA.getByRole("button", { name: "Share and collaborate" }).innerText(), "Live");
  await pageA.getByRole("button", { name: "Copy invite link" }).click();
  await waitToast(pageA, "Invite link copied");
  assert.equal(await pageA.evaluate(() => navigator.clipboard.readText()), inviteLink);
  await pageA.screenshot({ path: ".shots/next-e2e-collab-panel.png" });

  // B opens the invite link: it auto-joins and adopts the shared board.
  await pageB.goto(inviteLink, { waitUntil: "domcontentloaded" });
  await pageB.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageB.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1,
    null,
    { timeout: 12000 },
  );
  await pageB.waitForSelector(".onboarding__card", { state: "detached" });
  await pageB.waitForFunction(
    () => document.querySelector(".floating-share")?.textContent?.includes("Live"),
    null,
    { timeout: 8000 },
  );
  const bFirst = await pageB.evaluate(() => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted);
    return { id: el.id, type: el.type };
  });
  assert.equal(bFirst.id, firstElement.id, "joiner adopts the room scene");
  assert.equal(bFirst.type, "rectangle");

  // A sees B's cursor and presence live.
  await pageA.keyboard.press("Escape");
  await pageA.waitForSelector(".share-popover", { state: "detached" });
  await pageB.mouse.move(900, 500);
  await pageB.mouse.move(960, 540, { steps: 5 });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.length === 1 && Boolean(collaborators[0].pointer);
  }, null, { timeout: 8000 });
  const aCollab = await pageA.evaluate(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return { count: collaborators.length, hasPointer: Boolean(collaborators[0].pointer), username: collaborators[0].username };
  });
  assert.equal(aCollab.count, 1);
  assert.equal(aCollab.hasPointer, true);
  assert.ok(aCollab.username);

  // B renames itself, draws a second shape, and styles it from the sidebar.
  await pageB.getByRole("button", { name: "Share and collaborate" }).click();
  await pageB.waitForSelector(".share-popover");
  await pageB.getByLabel("Display name").fill("Bob");
  await pageB.keyboard.press("Escape");
  await pageB.waitForSelector(".share-popover", { state: "detached" });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.some((collaborator) => collaborator.username === "Bob");
  }, null, { timeout: 8000 });

  await pageB.getByRole("button", { name: "Rectangle", exact: true }).click();
  await pageB.mouse.move(800, 350);
  await pageB.mouse.down();
  await pageB.mouse.move(960, 470, { steps: 8 });
  await pageB.mouse.up();
  await pageB.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await pageA.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2, null, { timeout: 8000 });
  const secondElementId = await pageA.evaluate((firstId) => {
    const el = window.__inkoApi.getSceneElements().find((item) => !item.isDeleted && item.id !== firstId);
    return el?.id ?? null;
  }, firstElement.id);
  assert.ok(secondElementId, "A receives B's new shape");

  await pageB.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await pageB.waitForSelector(".props-sidebar");
  await pageB.waitForTimeout(200);
  await pageB.getByRole("button", { name: "Coral", exact: true }).click();
  await pageA.waitForFunction(
    (id) => window.__inkoApi.getSceneElements().some((el) => el.id === id && el.strokeColor === "#EF4444"),
    secondElementId,
    { timeout: 8000 },
  );

  // A styles the first shape; B receives it back (two-way sync).
  await pageA.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await pageA.waitForSelector(".props-sidebar");
  await pageA.evaluate((id) => {
    window.__inkoApi.updateScene({ appState: { selectedElementIds: { [id]: true } } });
  }, firstElement.id);
  await pageA.waitForTimeout(250);
  await pageA.getByRole("button", { name: "Butter", exact: true }).click();
  await pageB.waitForFunction(
    (id) => window.__inkoApi.getSceneElements().some((el) => el.id === id && el.backgroundColor === "#FFF3CC"),
    firstElement.id,
    { timeout: 8000 },
  );
  await pageB.screenshot({ path: ".shots/next-e2e-collab-bob.png" });

  // A's share panel lists both participants.
  await pageA.getByRole("button", { name: "Close properties" }).click();
  await pageA.waitForSelector(".props-sidebar", { state: "detached" });
  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.waitForFunction(
    () => document.querySelector(".share-popover")?.textContent?.includes("2 people in room"),
    null,
    { timeout: 8000 },
  );
  const panelText = await pageA.locator(".share-popover").innerText();
  assert.match(panelText, /Alice/);
  assert.match(panelText, /Bob/);
  await pageA.screenshot({ path: ".shots/next-e2e-collab-live.png" });
  await pageA.keyboard.press("Escape");
  await pageA.waitForSelector(".share-popover", { state: "detached" });

  // C joins the same room with the code from the share panel.
  const contextC = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pageC = await contextC.newPage();
  watch(pageC, errors, external);
  await pageC.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await pageC.waitForSelector(".onboarding__card");
  await pageC.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await pageC.waitForTimeout(500);
  await pageC.getByRole("button", { name: "Share and collaborate" }).click();
  await pageC.waitForSelector(".share-popover");
  await pageC.getByLabel("Room code").fill(roomCode);
  await pageC.getByRole("button", { name: "Join", exact: true }).click();
  await pageC.waitForFunction(
    () => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2,
    null,
    { timeout: 10000 },
  );
  await pageC.waitForSelector(".onboarding__card", { state: "detached" });
  await pageC.waitForSelector(".share-status.is-connected", { timeout: 8000 });
  await pageA.waitForFunction(() => {
    const collaborators = Array.from(window.__inkoApi.getAppState().collaborators.values());
    return collaborators.length === 2;
  }, null, { timeout: 8000 });
  await contextC.close();

  // A leaves: URL is cleaned, cursors clear, board stays saved locally.
  await pageA.getByRole("button", { name: "Share and collaborate" }).click();
  await pageA.waitForSelector(".share-popover");
  await pageA.getByRole("button", { name: "Leave live session" }).click();
  await pageA.waitForSelector(".share-popover", { state: "detached" });
  await waitToast(pageA, "Left the live session");
  assert.equal(await pageA.getByRole("button", { name: "Share and collaborate" }).innerText(), "Share");
  assert.equal(new URL(pageA.url()).searchParams.get("room"), null);
  await pageA.waitForFunction(
    () => window.__inkoApi.getAppState().collaborators.size === 0,
    null,
    { timeout: 5000 },
  );
  assert.equal(await count(pageA), 2, "leaving a live session keeps the local board");

  assert.deepEqual(external, [], "collaboration stays same-origin");
  assert.deepEqual(errors, [], "collaboration should log no console/page errors");
  await contextA.close();
  await contextB.close();
  console.log("collaboration flow ✓  (share link, copy link, auto-join, presence + cursors, two-way scene sync, sidebar styling, room code, leave)");
}
