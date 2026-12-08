import test from "node:test";
import assert from "node:assert/strict";
import {
  HERO_POSES,
  heroSequence,
  heroSpritePosition,
  heroZoneFromPosition,
} from "../hero.mjs";

test("hero zones respect boundaries inside an offset container", () => {
  assert.equal(heroZoneFromPosition(100, 100, 1000), "left");
  assert.equal(heroZoneFromPosition(419.99, 100, 1000), "left");
  assert.equal(heroZoneFromPosition(420, 100, 1000), "center");
  assert.equal(heroZoneFromPosition(780, 100, 1000), "center");
  assert.equal(heroZoneFromPosition(780.01, 100, 1000), "right");
  assert.equal(heroZoneFromPosition(1100, 100, 1000), "right");
});

test("outside, collapsed and invalid hero bounds cannot trigger a sequence", () => {
  for (const [x, left, width] of [
    [99, 100, 1000],
    [1101, 100, 1000],
    [100, 100, 0],
    [100, 100, -1],
    [NaN, 0, 1000],
    [100, Infinity, 1000],
    [100, 0, Infinity],
  ]) {
    assert.equal(heroZoneFromPosition(x, left, width), null);
  }
});

test("all six poses map to distinct cells of the 3 by 2 sprite", () => {
  assert.deepEqual(Object.values(HERO_POSES), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(Object.values(HERO_POSES).map(heroSpritePosition), [
    "0% 0%", "50% 0%", "100% 0%", "0% 100%", "50% 100%", "100% 100%",
  ]);
  for (const pose of [-1, 6, 1.5, NaN, "0"]) {
    assert.throws(() => heroSpritePosition(pose), RangeError);
  }
});

test("side glances hold for 2.4 seconds and return to work", () => {
  for (const zone of ["left", "right"]) {
    const sequence = heroSequence(zone);
    assert.deepEqual(sequence.map(item => item.state), [zone, "idle"]);
    assert.equal(sequence[0].holdMs, 2400);
    assert.equal(sequence.at(-1).pose, HERO_POSES.idle);
  }
});

test("greeting notices, waves, points to the work and returns to idle", () => {
  const sequence = heroSequence("center");
  assert.deepEqual(sequence.map(item => item.pose), [3, 4, 5, 0]);
  assert.deepEqual(sequence.map(item => item.state), ["notice", "wave", "point", "idle"]);
  assert.equal(sequence.reduce((total, item) => total + item.holdMs, 0), 3800);
  assert.ok(sequence.every(item => Object.isFrozen(item)));
  assert.ok(Object.isFrozen(sequence));
});

test("reduced motion has no side glances or timed greeting frames", () => {
  assert.deepEqual(heroSequence("left", { reducedMotion: true }), []);
  assert.deepEqual(heroSequence("right", { reducedMotion: true }), []);
  assert.deepEqual(heroSequence("center", { reducedMotion: true }), [
    { state: "point", pose: 5, holdMs: 0 },
  ]);
  assert.deepEqual(heroSequence(null), []);
  assert.deepEqual(heroSequence("outside"), []);
  assert.deepEqual(heroSequence("toString"), []);
});
