import assert from 'node:assert/strict';
import { createVerifiedIncline } from '../lib/server/agent-runtime/physics-incline.ts';

const model = {
  angle_deg: 30,
  friction: 0.2,
  mass_kg: 2,
  initial_speed: 1,
  distance_m: 2,
  gravity: 10,
};
const { html, evidence } = await createVerifiedIncline(model);
assert.deepEqual(evidence.model, model);
assert.equal(evidence.verification.passed, true);
assert.equal(evidence.result.status, 'reached');
assert(Math.abs(evidence.result.acceleration - 3.267949192431122) < 1e-12);
assert(Math.abs(evidence.verification.kinetic_change - 13.0717967697) < 1e-9);
assert(html.includes(evidence.evidence_id));
assert(!html.includes('__PHYSICS_EVIDENCE__'));
assert(!/https?:\/\//.test(html));

const stopped = await createVerifiedIncline({ ...model, angle_deg: 0 });
assert.equal(stopped.evidence.result.status, 'stopped');
assert.equal(stopped.evidence.result.final_speed, 0);
await assert.rejects(createVerifiedIncline({ ...model, initial_speed: 0 }));
await assert.rejects(createVerifiedIncline({ ...model, angle_deg: 90 }));
await assert.rejects(createVerifiedIncline(model, AbortSignal.abort()));
console.log(
  'Node → Python bridge: reference case, stop event, input limits and cancellation passed.',
);
