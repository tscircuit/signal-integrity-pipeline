"""Full-vector guided modes of a uniform lossless pair. Lengths in mm.

Run with OPENBLAS_NUM_THREADS=1 and the versions in simulation-accuracy.md.
No pipeline matrices, solver code, or fitted effective permittivity are used.
"""
import numpy as np
from scipy.sparse.linalg import eigsh
from skfem import Basis, BilinearForm, ElementTriN1, ElementTriP1, MeshTri
from skfem.helpers import curl, dot, grad


def grid(edges, n):
    # Cosine grading towards conductor corners on both sides of each interval.
    t = (1 - np.cos(np.linspace(0, np.pi, n + 1))) / 2
    return np.unique(np.concatenate([a + (b - a) * t for a, b in zip(edges, edges[1:])]).round(12))


def modes(n, extent, odd, homogeneous=False):
    # Half of a 1 mm wide, 0.035 mm thick pair separated by 0.5 mm.
    x = grid([0, 0.25, 1.25, 3, 7, extent], n)
    y = grid([0, 1, 1.035, 3, 7, extent], n)
    mesh = MeshTri.init_tensor(x, y)
    mesh = mesh.remove_elements(mesh.elements_satisfying(
        lambda p: (p[0] > 0.25) & (p[0] < 1.25) & (p[1] > 1) & (p[1] < 1.035)
    ))
    basis = Basis(mesh, ElementTriN1() * ElementTriP1())
    # Ground, outer box and copper are electric walls. Even mode has a
    # magnetic symmetry wall, i.e. natural boundary condition at x = 0.
    walls = mesh.boundary_facets()
    if not odd:
        walls = walls[mesh.p[0, mesh.facets[:, walls]].mean(axis=0) > 0]
    free = basis.complement_dofs(basis.get_dofs(facets=walls))

    @BilinearForm
    def mass(e, z, v, q, w):
        er = 4.0 if homogeneous else np.where(w.x[1] < 1, 4.0, 1.0)
        return er * (dot(e, v) + z * q)

    @BilinearForm
    def stiffness(e, z, v, q, w):
        # E = (e_x, e_y, i z) exp(i beta s), with s along the line.
        return curl(e) * curl(v) + dot(grad(z) - w.beta * e, grad(q) - w.beta * v)

    m = mass.assemble(basis)[free][:, free]
    for beta in (0.035, 0.175):
        a = stiffness.assemble(basis, beta=beta)[free][:, free]
        # Shift just below the lower physical bound beta²/max(er).
        k2 = eigsh(a, k=1, M=m, sigma=0.24 * beta**2, return_eigenvectors=False,
                   v0=np.random.default_rng(42).normal(size=len(free)))[0]
        freq = np.sqrt(k2) * 299792458 / (2 * np.pi * 1e6)
        print(n, extent, "odd" if odd else "even", homogeneous, beta,
              "GHz", round(freq, 7), "ps/mm", round(beta / np.sqrt(k2) * 1e9 / 299792458, 7), flush=True)


if __name__ == "__main__":
    modes(8, 20, False, True)
    for order, boundary in [(8, 20), (12, 20), (16, 20), (16, 40), (24, 40)]:
        for parity in [False, True]:
            modes(order, boundary, parity)
