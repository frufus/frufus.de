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

**The page never asks for more than two pictures ahead.** Otherwise the queue grows
where the graphics card is slow, and the pace is steered by the wrong number.

**Risk:** a software browser cannot show a WebGPU canvas. The pictures were compared
offscreen; the canvas itself has to be checked on real devices.
