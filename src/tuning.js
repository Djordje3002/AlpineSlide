// Dimensions are metres. The two handling profiles share geometry and have
// different steering, tyre and drive parameters for the square and the road.
const cars = {
  E30: {
    halfLength: 2.18, wheelbase: 2.56,
    street: { rack: 8.2, thrust: 8.25, drag: .00535, slip: .67, lock: .336, lateral: 15.4, yaw: 1.18, rate: 8 },
    practice: { rack: 8.8, thrust: 9.8, drag: .017, yaw: 1.16, rate: 9, grip: 5.92 }
  },
  E34: {
    halfLength: 2.36, wheelbase: 2.78,
    street: { rack: 7.2, thrust: 8.6, drag: .0049, slip: .615, lock: .326, lateral: 15, yaw: 1.11, rate: 7.3 },
    practice: { rack: 7.4, thrust: 10.1, drag: .015, yaw: 1.08, rate: 7, grip: 5.92 }
  },
  W201: {
    halfLength: 2.27, wheelbase: 2.665,
    street: { rack: 8.6, thrust: 8.48, drag: .00508, slip: .71, lock: .33, lateral: 15.65, yaw: 1.16, rate: 8.2 },
    practice: { rack: 9.2, thrust: 10, drag: .016, yaw: 1.135, rate: 9.3, grip: 6.04 }
  }
}

export function tuning(model) {
  return cars[model] || cars.E30
}
