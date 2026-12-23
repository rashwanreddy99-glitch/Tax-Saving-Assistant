import test from "node:test";
import assert from "node:assert/strict";
import {
  clamp01,
  computeBarPercent,
  easeOutCubic,
  easeOutQuart,
  interpolateValue,
  shouldSkipCountAnimation,
} from "./motionMath";

test("clamp01 bounds values cleanly", () => {
  assert.equal(clamp01(-0.5), 0);
  assert.equal(clamp01(0), 0);
  assert.equal(clamp01(0.42), 0.42);
  assert.equal(clamp01(1), 1);
  assert.equal(clamp01(2.5), 1);
  assert.equal(clamp01(Number.NaN), 0);
});

test("easing curves start at 0, end at 1, and decelerate smoothly", () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.ok(easeOutCubic(0.5) > 0.5, "easeOutCubic should be ahead of linear at midpoint");

  assert.equal(easeOutQuart(0), 0);
  assert.equal(easeOutQuart(1), 1);
  assert.ok(easeOutQuart(0.5) > easeOutCubic(0.5), "easeOutQuart decelerates stronger than cubic");
});

test("interpolateValue handles positive, negative, and identical values", () => {
  assert.equal(interpolateValue(0, 1000, 0), 0);
  assert.equal(interpolateValue(0, 1000, 1), 1000);
  assert.ok(interpolateValue(0, 1000, 0.5) > 500);
  assert.equal(interpolateValue(500, 100, 1), 100);
  assert.equal(interpolateValue(Number.NaN, 250, 1), 250);
});

test("computeBarPercent clamps to [0, 100] and guards divide-by-zero", () => {
  assert.equal(computeBarPercent(75000, 150000), 50);
  assert.equal(computeBarPercent(200000, 150000), 100);
  assert.equal(computeBarPercent(-500, 150000), 0);
  assert.equal(computeBarPercent(50000, 0), 0);
});

test("shouldSkipCountAnimation respects reduced motion and tiny deltas", () => {
  assert.equal(shouldSkipCountAnimation(0, 100000, true), true);
  assert.equal(shouldSkipCountAnimation(100, 100, false), true);
  assert.equal(shouldSkipCountAnimation(100, 100.001, false), true);
  assert.equal(shouldSkipCountAnimation(0, 120000, false), false);
});
