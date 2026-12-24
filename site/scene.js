// Every submission as one page in 3D. Plain WebGL2, one draw call, no library.
// Positions are in CSS pixels, so the same layout maths places the pages, the HTML labels and the pointer hits.
const Scene = (canvas, count) => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const VS = `#version 300 es
  layout(location=0) in vec3 v; layout(location=1) in vec3 n; layout(location=2) in vec4 a; layout(location=3) in vec4 b; layout(location=4) in vec4 m;
  uniform vec2 res, rot, c; uniform float t, scan, far;
  out vec2 uv; out float lit, light, hot, wide, head; flat out int front;
  void main(){
    float e = clamp((t - m.z) / .55, 0., 1.); e = e*e*(3. - 2.*e);
    vec4 q = mix(a, b, e); float arc = sin(3.14159*e), s = arc * (1.4 + m.z*3.), z = arc * far * (.3 + m.z);
    vec3 p = v * vec3(q.zw, clamp(q.z*.3, .5, 5.)), nn = n;
    p.xz = mat2(cos(s), sin(s), -sin(s), cos(s)) * p.xz; nn.xz = mat2(cos(s), sin(s), -sin(s), cos(s)) * nn.xz;
    p += vec3(q.xy - c, z);
    p.xz = mat2(cos(rot.y), sin(rot.y), -sin(rot.y), cos(rot.y)) * p.xz;
    p.yz = mat2(cos(rot.x), sin(rot.x), -sin(rot.x), cos(rot.x)) * p.yz;
    float k = 1500. / (1500. - p.z); vec2 at = (c + p.xy * k) / res * 2. - 1.;
    gl_Position = vec4(at.x, -at.y, -p.z / 3000., 1.);
    uv = v.xy + .5; front = n.z > .5 ? 1 : 0; wide = q.z; hot = m.w;
    lit = abs(mix(floor(m.x), floor(m.y), e)) / 1000.;
    float id = float(gl_InstanceID); head = clamp(1. - (scan - id) / 14., 0., 1.) * step(id, scan);
    if (id > scan) lit = -1.;
    light = .62 + .38 * max(nn.z, 0.) - .12 * nn.y;
  }`, FS = `#version 300 es
  precision highp float; in vec2 uv; in float lit, light, hot, wide, head; flat in int front; out vec4 o;
  void main(){
    vec3 pale = vec3(.85,.90,.93), dark = vec3(.20,.285,.36), amber = vec3(1.,.698,.102);
    vec3 k = lit < 0. ? dark : uv.y < lit ? pale : dark;
    if (front == 1 && wide > 7.) { float r = fract(uv.y * 6.); if (r > .35 && r < .62 && uv.x > .16 && uv.x < (uv.y > .8 ? .55 : .84) && uv.y > .12 && uv.y < .92) k *= .72; }
    k = mix(k, amber, max(head, hot)); o = vec4(k * light, 1.);
  }`;
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
  const P = gl.createProgram(); gl.attachShader(P, make(gl.VERTEX_SHADER, VS)); gl.attachShader(P, make(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(P); gl.useProgram(P);
  const U = Object.fromEntries(['res', 'rot', 'c', 't', 'scan', 'far'].map(k => [k, gl.getUniformLocation(P, k)]));
  const cube = []; // six faces, two triangles each, with normals
  for (const [n, u, w] of [[[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]]])
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) cube.push(...n.map((x, k) => (x + i * u[k] + j * w[k]) / 2), ...n);
  const buffer = (data, use) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
  const attr = (loc, size, stride, off, div) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(loc, div); };
  buffer(new Float32Array(cube), gl.STATIC_DRAW); attr(0, 3, 24, 0, 0); attr(1, 3, 24, 12, 0);
  const A = new Float32Array(count * 4), B = new Float32Array(count * 4), M = new Float32Array(count * 4);
  const bufs = [A, B, M].map((d, i) => { const b = buffer(d, gl.DYNAMIC_DRAW); attr(2 + i, 4, 16, 0, 1); return b; });
  const send = (...which) => which.forEach(i => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, [A, B, M][i]); });
  gl.enable(gl.DEPTH_TEST); gl.clearColor(20 / 255, 32 / 255, 42 / 255, 1);
  for (let i = 0; i < count; i++) M[i * 4 + 2] = ((i * 7919) % 1000) / 1000 * .45;

  let W = 0, H = 0, t = 1, far = 260, rot = [0, 0], base = [0, 0], tilt = [0, 0], centre = [0, 0], running = false, last = 0, visible = true, speed = 1 / 1.5, scan = 0, onScan = () => {};
  const ease = i => { const e = Math.min(1, Math.max(0, (t - M[i * 4 + 2]) / .55)); return e * e * (3 - 2 * e); };
  const now = i => { const e = ease(i); return [0, 1, 2, 3].map(k => A[i * 4 + k] + (B[i * 4 + k] - A[i * 4 + k]) * e); };
  const project = (x, y) => { let px = x - centre[0], py = y - centre[1]; const z1 = px * Math.sin(rot[1]); px *= Math.cos(rot[1]); const z = z1 * Math.cos(rot[0]) + py * Math.sin(rot[0]), yy = py * Math.cos(rot[0]) - z1 * Math.sin(rot[0]), k = 1500 / (1500 - z); return [centre[0] + px * k, centre[1] + yy * k, k]; };
  const frame = ms => {
    const dt = Math.min(.05, Math.max(0, ms - last) / 1000); // a frame can be stamped earlier than the click that woke it last = ms;
    t = Math.min(1, t + dt * speed);
    if (scan < count) { scan = Math.min(count, scan + dt * count / 7); onScan(Math.floor(scan)); }
    let still = true;
    for (const k of [0, 1]) { const goal = base[k] + tilt[k], d = goal - rot[k]; rot[k] += d * Math.min(1, dt * 5); if (Math.abs(d) > .0008) still = false; }
    gl.uniform2f(U.res, W, H); gl.uniform2f(U.rot, ...rot); gl.uniform2f(U.c, ...centre); gl.uniform1f(U.t, t); gl.uniform1f(U.scan, scan >= count ? count + 99 : scan); gl.uniform1f(U.far, far);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
    running = visible && !(still && t >= 1 && scan >= count); if (running) requestAnimationFrame(frame);
  };
  const wake = () => { if (!running && visible) { running = true; last = performance.now(); requestAnimationFrame(frame); } };
  return {
    size(w, h) { W = w; H = h; const d = Math.min(devicePixelRatio || 1, 2); canvas.width = w * d; canvas.height = h * d; gl.viewport(0, 0, canvas.width, canvas.height); wake(); },
    // places: one [x, y, w, h, share lit] per page, x and y at the centre of the page
    go(places, { angle = [0, 0], middle, jump = false } = {}) {
      for (let i = 0; i < count; i++) { const c = now(i), l = ease(i) > .5 ? M[i * 4 + 1] : M[i * 4]; A.set(c, i * 4); M[i * 4] = l; }
      places.forEach((p, i) => { B.set(p.slice(0, 4), i * 4); M[i * 4 + 1] = Math.round(p[4] * 1000); });
      centre = middle; base = angle; t = 0; if (jump) { A.set(B); for (let i = 0; i < count; i++) M[i * 4] = M[i * 4 + 1]; t = 1; rot = [...angle]; }
      send(0, 1, 2); wake();
    },
    light(set) { for (let i = 0; i < count; i++) M[i * 4 + 3] = set && set.has(i) ? 1 : 0; send(2); wake(); },
    lean(x, y) { tilt = [y * -.05, x * .07]; wake(); },
    hit(x, y) { let best = -1, near = 1e9; for (let i = 0; i < count; i++) { const [cx, cy, w, h] = now(i), [px, py, k] = project(cx, cy), dx = Math.abs(px - x), dy = Math.abs(py - y); if (dx <= w * k / 2 + 3 && dy <= h * k / 2 + 3 && dx + dy * .2 < near) { near = dx + dy * .2; best = i; } } return best; },
    see(on) { visible = on; if (on) wake(); }, skip() { scan = count; onScan(count); wake(); }, watch(f) { onScan = f; }
  };
};
