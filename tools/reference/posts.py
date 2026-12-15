"""Independent infinite-plane via reference. Run with Python 3 and NumPy."""
import numpy as np


def solve(centres, radius, count):
    # Unit potential on the first wall and zero on all others, plus an
    # unknown common offset. Place line sources strictly inside the metal.
    # Half-radius keeps singularities away from every collocation point.
    angles = 2 * np.pi * np.arange(count) / count
    ring = np.broadcast_to(radius, centres.shape)[:, None] * np.exp(1j * angles)
    sources = (centres[:, None] + ring / 2).ravel()
    walls = (centres[:, None] + ring).ravel()
    kernel = -np.log(abs(walls[:, None] - sources))
    ones = np.ones((len(walls), 1))
    system = np.block([[kernel, ones], [ones.T, np.zeros((1, 1))]])
    target = np.zeros(len(walls) + 1)
    target[:count] = 1
    solution = np.linalg.solve(system, target)
    currents = solution[:-1].reshape(-1, count).sum(axis=1)
    # Check the boundary between collocation points.
    mid = (centres[:, None] + ring * np.exp(1j * np.pi / count)).ravel()
    residual = -np.log(abs(mid[:, None] - sources)) @ solution[:-1]
    error = max(abs(residual + solution[-1] - target[:-1]))
    # mu0/(2 pi) times a 0.2 mm gap, in pH.
    return 40 / currents[0], -currents[-1] / currents[0], error


for positions, radius in [
    ([0, 0.6, 1.2], 0.168),
    ([0, 0.6, 0.8j], [0.168, 0.118, 0.218]),
    ([0, 0.45, 0.8, 1.15, 1.5, 1.85, 2.2, 2.55, 2.9, -2.9], 0.068),
]:
    print("points/wall, pH, last return fraction, midpoint residual")
    for count in (24, 36, 48, 60):
        print(count, *solve(np.array(positions), radius, count))

# Equilateral two-signal coupon. With port two held at zero potential,
# the effective loop is L - M²/L = 3L/4 since symmetry gives M = L/2.
# Scale the 0.2 mm reference result to the facing copper surfaces.
triangle = np.array([-0.5j, 0.5j, np.sqrt(3)/2])
print("points/wall, mutual pH, midpoint residual")
for count in (24, 36, 48, 60):
    effective, _, error = solve(triangle, 0.068, count)
    print(count, effective * (0.8478 - 0.1146) / 0.2 * 2 / 3, error)

# Asymmetric four-port test. Prescribe net currents directly, one ampere
# on a single signal and zero on each other signal. All grounds share
# one potential. Unknown signal potentials give the inductance columns.
centres = np.array([7.32+1.25j, 1.92+9.06j, 5.79+7.86j, 2.67+9.44j,
                    4.65+3.61j, 3.96+7.06j, 7.72j, 6.74+0.51j,
                    2.74+5.99j, 4.78+2.51j, 5.29+3.19j])
radii = np.array([.3, .2, .3, .2, .3, .3, .4, .3, .4, .2, .2])/2 + .018
for count in (24, 36, 48, 60):
    ring = radii[:, None] * np.exp(2j * np.pi * np.arange(count) / count)
    sources = (centres[:, None] + ring / 2).ravel()
    walls = (centres[:, None] + ring).ravel()
    kernel = -np.log(abs(walls[:, None] - sources))
    basis = np.repeat(np.eye(len(centres), 4), count, axis=0)
    constraints = np.column_stack((basis, np.ones(len(walls))))
    system = np.block([[kernel, -constraints], [constraints.T, np.zeros((5, 5))]])
    target = np.zeros((len(walls) + 5, 4))
    target[-5:-1] = np.eye(4)
    solution = np.linalg.solve(system, target)
    print(count, "gap pH", 40 * solution[-5:-1], "last ground fraction",
          -solution[-5-count:-5].sum(axis=0))
