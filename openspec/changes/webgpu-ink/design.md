# Design

**Two tanks, one interface.** Both give a `Tank`; only `engine.ts` knows there are
two. Rejected: one code base with a shared shader language. The WebGL tank is
finished and approved, and keeping both alike would hold the new one back.

**Water in 3D textures, ink in storage buffers, moved by compute shaders.** The
weight of the ink is added up in whole numbers, because only those can be added
atomically. Only the picture is drawn; its layers add up in `r32float` where the
device has `float32-blendable`, otherwise in 16 bits, a little paler.

**A canvas belongs to the first technique that used it.** So the way back to
WebGL 2 gets a fresh canvas element.

**The message that the graphics card is done is no clock.** Firefox gives it only
every 100 ms. The level is chosen by the card's own time stamps; a browser that
answers late and has none gets WebGL 2. The page stops asking for pictures when too
many are open, and "too many" allows for that delay.

**Rejected after measuring:** steering the pace by the time stamps. A card with little
to do slows its clock, looks busy and loses quality for nothing. Working out the
density of each piece beforehand, in a compute pass: no gain.

**Measured** on a Radeon R9 200 in Firefox 162 at level 5, 2406 × 1082, the same three
drops: WebGL 2 takes 9.2 ms per picture, WebGPU 7.0 ms. 5.6 ms of that go into adding
up the layers.

**Risk:** a software browser cannot show a WebGPU canvas. The pictures were compared
offscreen; the canvas itself has to be checked on real devices.
