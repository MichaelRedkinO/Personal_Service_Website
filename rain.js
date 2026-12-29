// The first screen: a photo-like picture of fuchsia at night, with depth and rain.
// The picture has a second, grey copy where light means near and dark means far. Near things move more, so it feels deep.
// This file runs as a worker, beside the page and not inside it, so scrolling and typing never wait for it.
const frag = `#version 300 es
precision highp float;
uniform sampler2D photo, depth;
uniform vec2 R, size;   // canvas and picture size
uniform vec2 focus;     // which part of the picture stays in view
uniform vec2 look;      // where the pointer is, from -1 to 1
uniform float T, dpr;
out vec4 color;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

// One sheet of rain. Every column has its own speed, length and brightness.
float rain(vec2 p, float cell, float speed, float seed) {
  p.x += p.y * .045;
  float i = floor(p.x / cell), x = (fract(p.x / cell) - .5) * cell, r = hash(i + seed), r2 = hash(i * 1.7 + seed + 4.);
  if (r2 > .42) return 0.;
  float gap = mix(420., 900., r), y = mod(p.y + T * speed * mix(.8, 1.25, r) + r2 * 4000., gap), len = mix(50., 130., r);
  float body = smoothstep(0., len, y) * step(y, len);
  return body * body * smoothstep(1.1, .1, abs(x)) * mix(.35, 1., r);
}
void main() {
  vec2 p = gl_FragCoord.xy / R; p.y = 1. - p.y;
  float a = R.x / R.y, b = size.x / size.y;
  vec2 fit = a > b ? vec2(1., b / a) : vec2(a / b, 1.);
  vec2 uv = (p * fit + (1. - fit) * focus - .5) * .97 + .5;
  float near = texture(depth, uv).r;
  vec2 sway = vec2(sin(T * .55) + .5 * sin(T * .9 + 1.), .35 * sin(T * .7)) * .0022;
  vec2 move = (look * vec2(.011, .007) + sway) * (near - .35);
  near = mix(near, texture(depth, uv + move).r, .5);
  uv += (look * vec2(.011, .007) + sway) * (near - .35);
  vec3 c = texture(photo, clamp(uv, .001, .999)).rgb;
  vec2 q = gl_FragCoord.xy / dpr; 
  float wet = rain(q, 21., 900., 1.) * .62 + rain(q + 7., 11., 640., 9.) * .36 + rain(q + 3., 43., 1300., 21.) * .95;
  float lit = .5 + dot(c, vec3(.3, .4, .3)) * 1.6;   // drops catch the light that is behind them
  c += vec3(.62, .52, 1.) * wet * lit;
  color = vec4(c, 1.);
}`;

let canvas, gl, at, page, scale = 1, slow = [], pics = {}, shown = "";
let time = 0, last = 0, on = true, visible = true, want = [0, 0], look = [0, 0];

function start() {
  gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return false;
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, "#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID<<1&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}"));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
  gl.useProgram(program);
  at = name => gl.getUniformLocation(program, name);
  canvas.addEventListener("webglcontextlost", () => { on = false; postMessage("off"); });
  return true;
}

async function picture(unit, url) {
  const bitmap = await createImageBitmap(await (await fetch(url)).blob());
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  return [bitmap.width, bitmap.height];
}

// page = { width, height, dpr } in CSS pixels. A tall screen gets its own picture.
async function layout() {
  const name = page.height > page.width ? "night-tall" : "night";
  if (name !== shown) {
    shown = name;
    pics.size = await picture(0, `images/${name}.webp`);
    await picture(1, `images/${name}-depth.webp`);
  }
  const dpr = Math.min(page.dpr, 1.5) * scale;
  canvas.width = Math.round(page.width * dpr); canvas.height = Math.round(page.height * dpr);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.uniform1i(at("photo"), 0); gl.uniform1i(at("depth"), 1);
  gl.uniform2f(at("R"), canvas.width, canvas.height);
  gl.uniform2f(at("size"), ...pics.size);
  gl.uniform2f(at("focus"), ...(name === "night" ? [.72, .4] : [.5, .6]));
  gl.uniform1f(at("dpr"), dpr);
  draw();
}

function draw() {
  gl.uniform1f(at("T"), time);
  gl.uniform2f(at("look"), ...look);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function frame(now) {
  if (!on || !visible) { last = 0; return; }
  requestAnimationFrame(frame);
  if (last && now - last < 15) return;
  if (last) slow.push(now - last);
  const step = last ? Math.min(.1, (now - last) / 1000) : .016; last = now;
  time += step;
  look = look.map((v, i) => v + (want[i] - v) * Math.min(1, step * 2.5));
  draw();
  if (slow.length === 15) { // a weak graphics card gets a smaller picture, and then a still one
    const usual = slow.sort((a, b) => a - b)[7]; slow = [];
    if (usual > 75) { if (scale > .5) { scale *= .7; layout(); } else { on = false; postMessage("still"); } }
  }
}
const run = () => requestAnimationFrame(frame);

onmessage = async ({ data }) => {
  if (data.canvas) {
    canvas = data.canvas; page = data.page; on = data.play;
    if (!start()) return postMessage("off");
    try { await layout(); } catch { return postMessage("off"); }
    postMessage("ready"); run();
  }
  else if (!gl || !pics.size) return;
  else if (data.page) { page = data.page; await layout(); }
  else if (data.point) want = data.point;
  else if ("play" in data) { const was = on; on = data.play; if (on && !was) run(); }
  else if ("visible" in data) { const was = visible; visible = data.visible; if (visible && !was) run(); }
};
