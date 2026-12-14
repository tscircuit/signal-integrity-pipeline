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
