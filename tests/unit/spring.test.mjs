// The motion helpers run outside the page, so they are tested with a stand-in frame clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import { project, rubberband, spring, tracker } from "../../src/ui/spring.js";

test("a spring settles even when every frame carries the same timestamp", async () => {
  // WebKit in CI did this, and a spring timed by frame timestamps never moved.
  globalThis.requestAnimationFrame = f => setTimeout(() => f(1000), 16);
  globalThis.cancelAnimationFrame = id => clearTimeout(id);
  const end = await new Promise(resolve => {
    let last = 0;
    spring({ from: 0, to: 420, velocity: -800, damping: 0.9, response: 0.45, onUpdate: x => (last = x), onDone: () => resolve(last) });
  });
  assert.equal(end, 420);
});

test("a spring lands even when the page stops sending frames", async () => {
  // WebKit in CI sometimes stopped frames during a gallery drag, which left it settling.
  globalThis.requestAnimationFrame = () => 0;
  globalThis.cancelAnimationFrame = () => {};
  const end = await new Promise(resolve => {
    let last = 0;
    spring({ from: 0, to: 420, onUpdate: x => (last = x), onDone: () => resolve(last) });
  });
  assert.equal(end, 420);
});

test("speed comes from the last two positions even when they arrive far apart", () => {
  const path = tracker(0, 0);
  path.add(300, 30);
  assert.equal(path.speed(), 100);
});

test("a flick projects forward and an edge resists more the further it is pulled", () => {
  assert.ok(project(1000) > 400);
  assert.equal(project(0), 0);
  assert.ok(rubberband(100, 400) < 100);
  assert.ok(rubberband(200, 400) - rubberband(100, 400) < rubberband(100, 400));
});
