/** Flat linear ngspice fixture with two resistively linked lines and one independent load. */
export const independentDeck = `Three lossless lines
.param z=50
Vref ref 0 0.75
Va a 0 PWL(
+ 0 0 100p 1 2n 1
+ )
Vb b 0 PWL(0 1 100p 0 2n 0)
Vc c 0 PWL(0 0 100p 1 2n 1)
Ta a 0 x 0 Z0={z} TD=20p
Tb b 0 y 0 Z0={z} TD=30p
Tc c 0 z 0 Z0={z} TD=40p
Rclock x y 100
Rx x ref 50
Rz z ref 50
.save v(ref) v(x) v(y) v(z)
.tran 10p 2n 0 10p
.control
run
let diff = v(x) - v(z)
set filetype=binary
write ignored.raw all
quit
.endc
.end`
