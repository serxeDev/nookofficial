// Ordered (Bayer 8x8) dithering of a slow noise field, one dot per cell.
const FRAG = `
precision highp float;
uniform vec2 uRes, uFocus; uniform float uT, uAmt, uCell, uFill;
float b2(vec2 a){ a = floor(a); return fract(a.x / 2. + a.y * a.y * .75); }
float b4(vec2 a){ return b2(.5 * a) * .25 + b2(a); }
float b8(vec2 a){ return b4(.5 * a) * .25 + b2(a); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .3 + noise(p * 4.3 + 3.) * .15; }
void main(){
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  vec2 p = (cell + .5) * uCell / uRes;
  vec2 q = vec2(p.x * uRes.x / uRes.y, p.y);
  float n = fbm(q * 2.4 + vec2(uT * .05, -uT * .03) + fbm(q * 1.5 - uT * .02));
  float d = distance(q, vec2(uFocus.x * uRes.x / uRes.y, uFocus.y));
  float v = (n - .42) * 1.25 + (.5 + uFill * .3) * exp(-d * d * 2.6) - .12;
  float on = step(b8(cell) + .02, v);
  float dotShape = 1. - smoothstep(.24, .36, length(fract(gl_FragCoord.xy / uCell) - .5));
  gl_FragColor = vec4(on * dotShape * uAmt);
}`;

const canvas = document.getElementById('dither');
const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true });
const state = { amount: 0.6, drift: true, focus: [0.85, 0.1], target: [0.85, 0.1], fill: 0 };
let uniforms, time = 20, last = 0;

if (gl) {
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0, 1); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, 'a');
  gl.vertexAttribPointer(gl.getAttribLocation(program, 'a'), 2, gl.FLOAT, false, 0, 0);
  uniforms = Object.fromEntries(['uRes', 'uFocus', 'uT', 'uAmt', 'uCell', 'uFill'].map((n) => [n, gl.getUniformLocation(program, n)]));
  addEventListener('resize', draw);
  requestAnimationFrame(loop);
} else canvas.classList.add('fallback');

function draw() {
  if (!gl) return;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = Math.round(innerWidth * dpr), hgt = Math.round(innerHeight * dpr);
  if (canvas.width !== w || canvas.height !== hgt) { canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt); }
  gl.uniform2f(uniforms.uRes, w, hgt);
  gl.uniform2f(uniforms.uFocus, ...state.focus);
  gl.uniform1f(uniforms.uT, time);
  gl.uniform1f(uniforms.uAmt, state.amount * 0.55);
  gl.uniform1f(uniforms.uCell, Math.round(5 * dpr));
  gl.uniform1f(uniforms.uFill, state.fill);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function loop(now) {
  requestAnimationFrame(loop);
  if (now - last < 66) return; // 15 fps is plenty, and stepping suits the look
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const moving = state.focus.some((f, i) => Math.abs(f - state.target[i]) > 0.002);
  if (!state.drift && !moving) return;
  if (state.drift) time += dt;
  state.focus = state.focus.map((f, i) => f + (state.target[i] - f) * (state.drift ? 0.12 : 1));
  draw();
}

/** amount 0–1, drift boolean, target [x, y] from the bottom left, fill 0–1 session progress. */
export function setDither(patch) {
  Object.assign(state, patch);
  if (!gl) canvas.style.opacity = state.amount;
  draw();
}
