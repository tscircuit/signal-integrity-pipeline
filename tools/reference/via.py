"""Axisymmetric electrostatic reference for tests/fixtures/via-antipad-coupon.tsx.

Use the same optional environment as microstrip.py. Coordinates in mm.
The reference integrates field energy in the volume swept by each triangle.
"""
import numpy as np
from skfem import Basis, BilinearForm, ElementTriP2, MeshTri, condense, solve
from skfem.helpers import dot, grad
from microstrip import grid


def capacitance(bottom, top, n, extent, inner=False, layered=True):
    r = grid(sorted({0, .068, .1, bottom/2, top/2, .6, 1.2, extent}), n)
    edges = [-extent, -.5, -.035, 0, .0994, .1146, .4812, .8478, .863,
              .9624, .9974, 1.5, .9624 + extent]
    if inner or layered:
        edges.extend([.3646, .3798, .5826, .5978])
    z = grid(sorted(edges), n)
    mesh = MeshTri.init_tensor(r, z)
    basis = Basis(mesh, ElementTriP2())
    r, z = basis.doflocs
    tol = 1e-10
    trace = ((r <= .068 + tol) & (z >= -tol) & (z <= .9624 + tol))
    trace |= (r <= .1 + tol) & (((z >= -.035 - tol) & (z <= tol)) |
                              ((z >= .9624 - tol) & (z <= .9974 + tol)))
    ground = ((r >= bottom/2 - tol) & (z >= .0994 - tol) & (z <= .1146 + tol))
    ground |= (r >= top/2 - tol) & (z >= .8478 - tol) & (z <= .863 + tol)

    if inner:
        ground |= (r >= bottom/2 - tol) & (z >= .3646 - tol) & (z <= .3798 + tol)
        ground |= (r >= top/2 - tol) & (z >= .5826 - tol) & (z <= .5978 + tol)

    @BilinearForm
    def field(u, v, w):
        radius, height = w.x
        er = np.where((height > 0) & (height < .9624), 4.2395740905057675, 1.)
        if layered:
            # Keep average laminate inside etched foil clearances.
            for low, high, value in [(0, .0994, 4.1), (.1146, .3646, 4.23),
                                    (.3798, .5826, 4.4), (.5978, .8478, 4.23),
                                    (.863, .9624, 4.1)]:
                er = np.where((height > low) & (height < high), value, er)
        return 2*np.pi*radius*er*dot(grad(u), grad(v))

    a = field.assemble(basis)
    potential = solve(*condense(a, np.zeros(basis.N), x=trace.astype(float),
                                D=np.flatnonzero(trace | ground)))
    return 8.8541878128 * potential @ (a @ potential)


if __name__ == "__main__":
    for n, extent in [(5, 3), (8, 3), (10, 6)]:
        for bottom, top in [(.3, .3), (.6, .6), (.3, .6)]:
            print(n, extent, bottom, top, capacitance(bottom, top, n, extent), flush=True)
        print(n, extent, "four planes", capacitance(.3, .3, n, extent, inner=True), flush=True)
