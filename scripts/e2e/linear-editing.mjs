import assert from "node:assert/strict";
import { BASE_URL, watch } from "./helpers.mjs";

export default async function linearEditingFlow(browser) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const external = [];
  watch(page, errors, external);

  const arrowState = () =>
    page.evaluate(() => {
      const appState = window.__inkoApi.getAppState();
      const elements = window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted);
      const arrow = elements.find((el) => el.type === "arrow");
      return {
        editingId: appState.editingLinearElement?.elementId ?? null,
        selectedIds: Object.keys(appState.selectedElementIds || {}).filter(
          (id) => appState.selectedElementIds[id],
        ),
        arrow: arrow
          ? {
              id: arrow.id,
              points: arrow.points.map((point) => [Math.round(point[0]), Math.round(point[1])]),
              x: Math.round(arrow.x),
              y: Math.round(arrow.y),
              start: arrow.startArrowhead,
              end: arrow.endArrowhead,
            }
          : null,
      };
    });

  await page.goto(`${BASE_URL}/app`, { waitUntil: "networkidle" });
  await page.waitForSelector(".onboarding__card");
  await page.waitForFunction(() => Boolean(window.__inkoApi), null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Start with a blank canvas/i }).click();
  await page.waitForSelector(".onboarding__card", { state: "detached" });

  // Drawing an arrow automatically opens the multi-point editor.
  await page.getByRole("button", { name: "Arrow", exact: true }).click();
  await page.mouse.move(400, 250);
  await page.mouse.down();
  await page.mouse.move(700, 350, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 1);
  await page.waitForFunction(
    () => {
      const appState = window.__inkoApi.getAppState();
      const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
      return Boolean(arrow) && appState.editingLinearElement?.elementId === arrow.id;
    },
    null,
    { timeout: 4000 },
  );
  let state = await arrowState();
  assert.equal(state.editingId, state.arrow.id, "arrow should open in flexible point-editing mode");

  // Drag the midpoint to bend the arrow and add a point.
  await page.mouse.move(520, 280, { steps: 4 });
  await page.mouse.move(550, 300, { steps: 6 });
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.move(560, 430, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  state = await arrowState();
  assert.equal(state.arrow.points.length, 3, "dragging the midpoint adds a vertex");

  // Drag the midpoint of the second segment to add another point.
  await page.mouse.move(612, 374, { steps: 4 });
  await page.mouse.move(638, 403, { steps: 6 });
  await page.waitForTimeout(160);
  await page.mouse.down();
  await page.mouse.move(720, 430, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  state = await arrowState();
  assert.equal(state.arrow.points.length, 4, "segment midpoints keep adding points");

  // Drag an existing vertex to move it.
  const secondPoint = [state.arrow.x + state.arrow.points[1][0], state.arrow.y + state.arrow.points[1][1]];
  await page.mouse.move(secondPoint[0] - 18, secondPoint[1] - 12, { steps: 4 });
  await page.mouse.move(secondPoint[0], secondPoint[1], { steps: 6 });
  await page.waitForTimeout(140);
  await page.mouse.down();
  await page.mouse.move(secondPoint[0] + 46, secondPoint[1] + 34, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const movedState = await arrowState();
  assert.ok(
    movedState.arrow.points[1][0] >= state.arrow.points[1][0] + 35 &&
      movedState.arrow.points[1][1] >= state.arrow.points[1][1] + 25,
    "dragging a vertex moves just that point",
  );
  assert.equal(movedState.editingId, state.arrow.id, "point editing stays active after moving a vertex");

  // Drag the body (away from point and midpoint handles) to move the whole arrow.
  const bodyState = await arrowState();
  const p0 = bodyState.arrow.points[0];
  const p1 = bodyState.arrow.points[1];
  const bodyX = bodyState.arrow.x + p0[0] + (p1[0] - p0[0]) * 0.3;
  const bodyY = bodyState.arrow.y + p0[1] + (p1[1] - p0[1]) * 0.3;
  await page.mouse.move(bodyX - 14, bodyY - 8, { steps: 4 });
  await page.mouse.move(bodyX, bodyY, { steps: 6 });
  await page.waitForTimeout(120);
  await page.mouse.down();
  await page.mouse.move(bodyX + 34, bodyY + 28, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const draggedState = await arrowState();
  assert.ok(
    Math.abs(draggedState.arrow.x - (bodyState.arrow.x + 34)) <= 3 &&
      Math.abs(draggedState.arrow.y - (bodyState.arrow.y + 28)) <= 3,
    "dragging the body moves the entire arrow",
  );
  assert.deepEqual(draggedState.arrow.points, bodyState.arrow.points, "moving the body keeps point geometry");

  // Arrowheads: put an arrowhead on the start so both ends have heads, then try triangle.
  await page.getByRole("button", { name: "Toggle properties sidebar" }).click();
  await page.waitForSelector(".props-sidebar");
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Arrow start arrowhead" }).click();
  await page.waitForFunction(() => {
    const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
    return arrow?.startArrowhead === "arrow" && arrow?.endArrowhead === "arrow";
  });
  await page.getByRole("button", { name: "Triangle end arrowhead" }).click();
  await page.waitForFunction(() => {
    const arrow = window.__inkoApi.getSceneElements().find((el) => el.type === "arrow" && !el.isDeleted);
    return arrow?.startArrowhead === "arrow" && arrow?.endArrowhead === "triangle";
  });
  state = await arrowState();
  assert.equal(state.arrow.start, "arrow");
  assert.equal(state.arrow.end, "triangle");
  assert.equal(await page.getByRole("button", { name: "Arrow start arrowhead" }).getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByRole("button", { name: "Triangle end arrowhead" }).getAttribute("aria-pressed"), "true");
  await page.screenshot({ path: ".shots/next-e2e-linear-arrowheads.png" });

  // Switching arrow types while editing keeps flexible point editing available.
  const arrowId = state.arrow.id;
  await page.getByRole("button", { name: "Round arrow" }).click();
  await page.waitForFunction(
    (id) => window.__inkoApi.getAppState().editingLinearElement?.elementId === id,
    arrowId,
    { timeout: 4000 },
  );
  assert.equal((await arrowState()).editingId, arrowId, "round arrows stay in point-editing mode");
  await page.getByRole("button", { name: "Elbow arrow" }).click();
  await page.waitForTimeout(350);
  await page.getByRole("button", { name: "Round arrow" }).click();
  await page.waitForFunction(
    (id) => window.__inkoApi.getAppState().editingLinearElement?.elementId === id,
    arrowId,
    { timeout: 4000 },
  );
  assert.equal((await arrowState()).editingId, arrowId, "round arrows return to point-editing mode");
  await page.getByRole("button", { name: "Close properties" }).click();
  await page.waitForSelector(".props-sidebar", { state: "detached" });

  // Lines use the same flexible multi-point editor.
  await page.getByRole("button", { name: "Line", exact: true }).click();
  await page.mouse.move(400, 560);
  await page.mouse.down();
  await page.mouse.move(700, 650, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => window.__inkoApi.getSceneElements().filter((el) => !el.isDeleted).length === 2);
  await page.waitForFunction(
    () => {
      const appState = window.__inkoApi.getAppState();
      const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
      return Boolean(line) && appState.editingLinearElement?.elementId === line.id;
    },
    null,
    { timeout: 4000 },
  );
  const lineBefore = await page.evaluate(() => {
    const appState = window.__inkoApi.getAppState();
    const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
    return { id: line?.id ?? null, editingId: appState.editingLinearElement?.elementId ?? null, points: line?.points?.length ?? 0 };
  });
  assert.equal(lineBefore.editingId, lineBefore.id, "line should open in flexible point-editing mode");
  await page.mouse.move(520, 590, { steps: 4 });
  await page.mouse.move(550, 605, { steps: 6 });
  await page.waitForTimeout(140);
  await page.mouse.down();
  await page.mouse.move(560, 740, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const lineAfter = await page.evaluate(() => {
    const line = window.__inkoApi.getSceneElements().find((el) => el.type === "line" && !el.isDeleted);
    return { points: line?.points?.length ?? 0 };
  });
  assert.equal(lineAfter.points, 3, "line midpoint drag adds a point");

  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
  await context.close();
  console.log("linear editing flow ✓  (auto point editor, repeated midpoint add, vertex move, body drag, arrowheads both ends, arrow types, line)");
}
