"""Regenerate normalized passive loss tables without board or waveform data."""

from pathlib import Path
import ast
import numpy as np
from scipy.optimize import least_squares, minimize, nnls

SOURCE = Path(__file__).resolve().parents[2] / "src/extraction/causal-loss.ts"


def table(name):
    text = SOURCE.read_text().split(f"const {name} = ", 1)[1]
    return np.array(ast.literal_eval(text.split("\n]", 1)[0] + "]"))


def basis(f, poles):
    x = poles / f[:, None]
    resistance = np.sqrt(2 * np.pi * x) / (1 + x**2)
    conductance = x / (1 + x**2)
    return resistance, x * resistance, conductance, np.pi * conductance**2


def wide():
    # Same fixed logarithmic frequency grid and normalization as causalLossPoles.
    poles = np.logspace(6.25, 10.5, 9)
    f = np.geomspace(10e6, 5e9, 201)
    r, x, g, slope = basis(f, poles)
    weights = []
    for name, rows in (("skinWeights", (r, x)), ("dielectricWeights", (g, slope))):
        result, _ = nnls(np.vstack(rows), np.ones(2 * len(f)))
        rounded = np.array([float(f"{value:.6g}") for value in result])
        print(name, rounded.tolist())
        np.testing.assert_array_equal(rounded, table(name))
        weights.append(rounded)
    return poles, *weights


def check(model, low, high):
    poles, skin, dielectric = model
    assert np.all(np.array(model) > 0)
    f = np.geomspace(low, high, 10001)
    r, x, g, slope = basis(f, poles)
    response = [
        r @ skin,
        x @ skin,
        (x @ skin) / (r @ skin),
        g @ dielectric,
        (slope @ dielectric) / (g @ dielectric),
    ]
    errors = np.max(np.abs(np.array(response) - 1), axis=1)
    print("peak sampled relative errors (R, X, X/R, G, slope/G)", errors)
    return errors


def edge(wide_model):
    f = np.geomspace(20e6, 2.5e9, 201)
    seed = np.geomspace(f[0], f[-1], 5)
    # Start from log-uniform quadrature.
    step = np.log(seed[1] / seed[0])
    start = np.log([seed, np.full(5, step / np.pi**1.5), np.full(5, 2 * step / np.pi)])
    grid = f[::2]
    refs = [(h, shifted(wide_model, h, grid)) for h in np.linspace(0, 25e6, 51)]

    def residual(y):
        poles, skin, dielectric = np.exp(y.reshape(3, 5))
        r, x, g, s = basis(f, poles)
        R, X, G, S = r @ skin, x @ skin, g @ dielectric, s @ dielectric
        errors = [R - 1, X - 1, X / R - 1, G - 1, S / G - 1]
        for h, b in refs:
            a = shifted((poles, skin, dielectric), h, grid)
            u, v = a.real / b.real, a.imag / b.imag
            errors.extend([u - 1, v - 1, v / u - 1])
        return np.concatenate(errors)

    y = start.ravel()
    for power in [1, 2, 4]:
        result = least_squares(lambda v: (residual(v) / 0.05) ** power, y, method="lm")
        y = result.x
    result = minimize(
        lambda v: v[-1],
        np.r_[y, max(abs(residual(y)))],
        method="SLSQP",
        constraints={"type": "ineq", "fun": lambda v: v[-1] - abs(residual(v[:-1]))},
        options={"ftol": 1e-11},
    )
    assert result.success, result.message
    y = result.x[:-1]
    model = np.exp(y.reshape(3, 5))
    rounded = np.array([[float(f"{v:.6g}") for v in row] for row in model])
    print("edgeLossCoefficients", rounded.T.tolist())
    np.testing.assert_array_equal(rounded.T, table("edgeLossCoefficients"))
    return rounded


def shifted(model, shift, f):
    p, w, _ = model
    return (
        (1j * f[:, None] / (p + shift + 1j * f[:, None]))
        @ (w * np.sqrt(2 * np.pi * p) * p / (p + shift))
    ) / np.sqrt(f)


def interpolation_bound(count, low, high):
    """Bound complex relative error over continuous frequency and all DC shifts."""
    span = np.log(high / low)
    u = np.linspace(0, span, 100001)
    nodes = span * (1 - np.cos(np.pi * (np.arange(count) + 0.5) / count)) / 2
    factors = np.abs(np.tanh((u[:, None] - nodes) / 4))
    # Each factor is at most one and 1/4-Lipschitz in log frequency.
    upper = np.prod(factors, axis=1).max() + count * (u[1] - u[0]) / 8
    return 2 * upper / (1 - upper)


if __name__ == "__main__":
    for count, low, high in [(5, 20e6, 2.5e9), (9, 10e6, 5e9)]:
        print(count, "direct strip relative impedance bound", interpolation_bound(count, low, high))
    reference = wide()
    reduced = edge(reference)
    assert np.all(check(reference, 10e6, 5e9) < 0.01)
    assert np.all(check(reduced, 20e6, 2.5e9) < 0.05)
    frequencies = np.geomspace(20e6, 2.5e9, 1001)
    errors = []
    absolute = []
    for shift in np.linspace(0, 25e6, 101):
        a = shifted(reduced, shift, frequencies)
        b = shifted(reference, shift, frequencies)
        # DC plus skin impedance divided by S sqrt(f), h = shift in Hz.
        dc = np.sqrt(2 * shift / frequencies)
        target = np.sqrt(2 * (shift / frequencies + 1j))
        absolute.append([np.max(abs((dc + z.real) / target.real - 1)) for z in (a, b)])
        r, x = a.real / b.real, a.imag / b.imag
        errors.append(np.max(abs(np.array([r, x, x / r]) - 1), axis=1))
    print("peak total R errors against square root (five, nine)", np.max(absolute, axis=0))
    print("peak shifted errors (R, X, X/R)", np.max(errors, axis=0))
    assert np.max(errors) < 0.05
