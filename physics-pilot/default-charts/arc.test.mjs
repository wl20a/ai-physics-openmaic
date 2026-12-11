import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeArc } from './arc.mjs';

const sample = { m: 0.2, M: 1.8, g: 10, R: 0.36, vC: 5 };
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' vs ' + b);

test('preserves entry and gives the textbook pressure at the top', () => {
  const arc = makeArc(sample);
  near(arc.speed(0), 5);
  near(arc.speed(Math.PI), 3);
  near(arc.drift + (1 - arc.k) * arc.speed(0), 5);
  near(arc.topPressure, 3);
  assert.equal(arc.end, 'top');
});
test('contact breaks before the top even when energy suffices for height', () => {
  const arc = makeArc({ ...sample, m: 1 });
  assert.ok(arc.speed(Math.PI) > 0);
  assert.equal(arc.end, 'detach');
  assert.ok(arc.limit < Math.PI);
  near(arc.normal(arc.limit), 0);
  assert.equal(arc.topPressure, null);
});
test('a low entry speed turns below the midpoint with contact', () => {
  const arc = makeArc({ ...sample, vC: 2 });
  assert.equal(arc.end, 'turn');
  assert.ok(arc.limit < Math.PI / 2 && arc.normal(arc.limit) > 0);
  assert.equal(arc.topPressure, null);
});
test('zero pressure at the top is a valid limiting point', () => {
  const arc = makeArc({ ...sample, m: 0.875 });
  assert.equal(arc.end, 'top');
  near(arc.topPressure, 0);
});
