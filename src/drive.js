import { tuning } from './tuning.js';

// Y up, -Z forward. The direction of travel lags the chassis on snow.
// Keeping momentum in polar form lets a slide scrub speed without spinning out.
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const follow = (n, goal, rate, dt) => n + (goal - n) * -Math.expm1(-rate * dt);
const approach = (n, amount) => Math.sign(n) * Math.max(0, Math.abs(n) - amount);

export function createDriver() {
  let yawRate, loose, recovery, contact;
  const driver = {
    reset(x = 0, z = 22, yaw = 0) {
      Object.assign(this, {
        x, z, yaw, vx: 0, vz: 0, speed: 0, steer: 0, slip: 0, impact: 0, distance: 0
      });
      yawRate = loose = recovery = contact = 0;
    },

    step(dt, input, model = 'E30') {
      const { practice, halfLength } = tuning(model);
      const gas = Number(input.gas || 0);
      const brake = Number(input.brake || 0);
      const hand = !!input.handbrake;
      const turn = input.turn ?? (Number(!!input.right) - Number(!!input.left));
      this.steer = follow(this.steer, turn, turn ? practice.rack : 10, dt);
      const lock = Math.abs(this.steer);
      this.impact = 0;
      recovery = Math.max(0, recovery - dt);
      contact = Math.max(0, contact - dt);
      // Brief handbrake taps loosen the rear even after the key is released.
      loose = hand ? 1 : Math.max(0, loose - dt * 1.55);

      let v = this.speed;
      if (brake && v > 0) v = approach(v, 15 * brake * dt);
      else if (gas && v < 0) v = approach(v, 13 * gas * dt);
      else if (gas && !brake) v += practice.thrust * gas * dt;
      else if (brake && !gas) v -= 5.5 * brake * dt;
      const drag = v < 0 ? 0.102 : practice.drag;
      const scrub = lock * Math.min(1, Math.abs(v) / 15) * 4.3;
      v = approach(v, (1.1 + drag * v * v + scrub + (hand ? gas ? 3.3 : 6 : 0)) * dt);
      this.speed = v;

      const abs = Math.abs(v);
      const direction = Math.sign(v);
      const speedFactor = Math.min(1, abs / 9);
      const response = practice.yaw + 0.28 * loose;
      const targetRate = -this.steer * direction * response * speedFactor;
      yawRate = follow(yawRate, targetRate, practice.rate, dt);
      const rotation = yawRate * dt;
      this.yaw += rotation;

      // On throttle, reduced lateral grip produces a stable drift angle.
      // Lift off to recover. Countersteering links turns without snapping.
      const drift = clamp((v - 3) / 8, 0, 1);
      const grip = 8 - drift * (4.6 + gas * (practice.grip - 4.6)) - drift * 0.92 * loose;
      this.slip = clamp((this.slip - rotation) * Math.exp(-dt * grip), -0.98, 0.98);
      if (abs < 0.2) this.slip = 0;
      const path = this.yaw + this.slip;
      this.vx = -Math.sin(path) * v;
      this.vz = -Math.cos(path) * v;
      this.x += this.vx * dt;
      this.z += this.vz * dt;
      this.distance += abs * dt;

      // Project the car's footprint onto the wall normal. A sideways
      // approach can skim much closer to the snowbank than a head-on one.
      const r = Math.hypot(this.x, this.z);
      if (r > 6.2 && r < 39.3) return;
      const nx = r ? this.x / r : 0;
      const nz = r ? this.z / r : 1;
      const front = -Math.sin(this.yaw) * nx - Math.cos(this.yaw) * nz;
      const extent = 1.03 + Math.abs(front) * (halfLength - .92);
      const inner = r < 10;
      const safe = inner ? 3.5 + extent : 42 - extent;
      const sign = inner ? -1 : 1;
      if ((r - safe) * sign <= 0) return;
      this.x = nx * safe;
      this.z = nz * safe;
      const into = (this.vx * nx + this.vz * nz) * sign;
      if (into <= 0) return;

      if (!contact) this.impact = into;
      contact = 0.25;
      const incidence = into / abs;
      if (incidence > 0.78 && into > 4.2 && !recovery) {
        this.speed = -direction * Math.max(2.5, abs * 0.24);
        this.slip *= 0.35;
        recovery = 1.1;
      } else {
        // Shallow hits slide along the wall. Assist the driver out of
        // repeated contact, including at low speed after a bounce.
        const tangent = Math.cos(path) * nx - Math.sin(path) * nz;
        const side = incidence > 0.94 && turn ? -turn : Math.sign(tangent * sign * direction) || 1;
        const correction = side * Math.min(Math.asin(clamp(incidence, 0, 1)), dt * 4.5);
        this.yaw += correction;
        this.speed *= Math.exp(-dt * 6 * incidence);
      }
      this.vx = -Math.sin(this.yaw + this.slip) * this.speed;
      this.vz = -Math.cos(this.yaw + this.slip) * this.speed;
    }
  };
  driver.reset();
  return driver;
}
