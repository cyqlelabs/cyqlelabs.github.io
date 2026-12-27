// The hero drawn with WebGL: worlds with depth, and a lens that bends what it shows.

const VERTEX = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size, lens, tilt;
uniform vec4 fit0, fit1, fit2;
uniform float time, radius, ratio, turned;
uniform int outer, inner;
uniform sampler2D world0, depth0, world1, depth1, world2, words0, words1, words2;
out vec4 color;

float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Two steps of parallax: read the depth, move, read again, so that edges bend less.
vec2 shift(sampler2D map, vec2 uv, vec2 amount){
  float d = texture(map, uv).r;
  d = texture(map, uv - amount * (d - .4)).r;
  return uv - amount * (d - .4);
}

vec3 lantern(vec2 at){
  vec2 uv = fit0.xy + at * fit0.zw;
  uv = shift(depth0, uv, tilt * .035);
  float far = texture(depth0, uv).r;
  float sea = smoothstep(.5, .56, uv.y) * smoothstep(.56, .74, uv.x) * (1. - smoothstep(.2, .5, far));
  uv.x += sea * sin(uv.y * 210. - time * 1.7 + sin(uv.x * 34.) * 2.) * .0014;
  vec3 c = texture(world0, uv).rgb;
  float warm = smoothstep(.42, .95, c.r) * smoothstep(.12, .5, c.r - c.b) * smoothstep(.04, .3, far);
  float flick = noise(vec2(time * 5., 0.) + floor(uv * vec2(14., 9.)) * 7.3);
  c *= 1. + warm * (flick * .75 - .12);
  c += vec3(1., .55, .18) * warm * warm * .16 * flick;
  // embers over the roofs
  vec2 g = vec2(uv.x * 26., uv.y * 15. + time * .32);
  vec2 cell = floor(g), q = fract(g) - .5;
  float seed = hash(cell);
  q -= vec2(sin(time * .8 + seed * 6.) * .24, .1);
  c += vec3(1., .62, .24) * smoothstep(.055, 0., length(q)) * step(.86, seed) * (.45 + .55 * sin(time * 2. + seed * 40.)) * smoothstep(.95, .3, uv.y);
  return c;
}

vec3 desk(vec2 at){
  vec2 uv = fit1.xy + at * fit1.zw;
  if (turned > .5) uv = vec2(1. - uv.y, uv.x);
  vec2 t = turned > .5 ? vec2(-tilt.y, tilt.x) : tilt;
  uv = shift(depth1, uv, t * .03);
  vec3 c = texture(world1, uv).rgb;
  // the desk lamp follows the hand
  float lamp = exp(-dot(at - lens / size, at - lens / size) * 2.6);
  c *= .5 + .75 * lamp;
  c = mix(c, c * vec3(1.1, .98, .8), lamp);
  float mote = noise(at * vec2(ratio, 1.) * 46. + vec2(time * .24, -time * .16));
  return c + vec3(1., .85, .6) * smoothstep(.9, 1., mote) * .22 * lamp;
}

vec3 look(int world, vec2 px){
  vec2 at = px / size;
  vec3 c; vec4 w;
  if (world == 0) { c = lantern(at); w = texture(words0, at); }
  else if (world == 1) { c = desk(at); w = texture(words1, at); }
  else { c = texture(world2, fit2.xy + at * fit2.zw).rgb; w = texture(words2, at); }
  return c * (1. - w.a) + w.rgb;
}

void main(){
  vec2 px = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y);
  vec2 to = px - lens;
  float d = length(to), rim = max(7., min(size.x, size.y) * .013);
  vec3 c = look(outer, px);
  float foot = smoothstep(.5, 1., px.y / size.y);
  c = mix(c, vec3(.032, .137, .161), foot * .93);
  c *= mix(1., .62, smoothstep(.16, 0., px.y / size.y));
  if (radius > 1.) {
    c *= 1. - .5 * smoothstep(radius * 1.35, radius, d - rim) * step(radius, d);
    if (d < radius + rim) {
      float k = d / radius;
      if (d < radius) {
        float bend = 1. / 1.22 + .3 * pow(k, 6.);
        float split = .012 * pow(k, 4.);
        vec3 r = look(inner, lens + to * (bend - split));
        vec3 g = look(inner, lens + to * bend);
        vec3 b = look(inner, lens + to * (bend + split));
        c = vec3(r.r, g.g, b.b);
        c *= 1. - .42 * smoothstep(.8, 1., k);
        vec2 n = to / radius;
        c += .2 * smoothstep(.34, 0., abs(length(n - vec2(.1, .12)) - .82)) * smoothstep(.1, -.9, n.x + n.y) * vec3(1., .97, .9);
      }
      float ring = (d - radius + 1.6) / rim;
      float on = smoothstep(-.02, .1, ring) * smoothstep(1., .85, ring);
      float around = atan(to.y, to.x);
      float shine = pow(.5 + .5 * cos(around + 2.2), 5.) + .5 * pow(.5 + .5 * cos(around - .8), 9.);
      vec3 brass = mix(vec3(.42, .24, .09), vec3(1., .81, .42), .2 + .8 * shine) * (.6 + .5 * sin(ring * 3.14));
      c = mix(c, brass, on);
    }
  }
  color = vec4(c + (hash(px + fract(time)) - .5) * .022, 1.);
}`;

/** Resolves to the painter, or to null when the browser has no WebGL 2. */
export async function glass(canvas, image) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const slot = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 2, gl.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (o, name) => (name in o ? o[name] : o[name] = gl.getUniformLocation(program, name)) });

  const names = ['world0', 'depth0', 'world1', 'depth1', 'world2', 'words0', 'words1', 'words2'];
  names.forEach((name, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.uniform1i(u[name], i);
  });
  const upload = (name, source) => {
    gl.activeTexture(gl.TEXTURE0 + names.indexOf(name));
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, name.startsWith('words'));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  };

  const maps = ['world0', 'depth0', 'world1', 'depth1'];
  const pictures = await Promise.all(['lantern/world', 'lantern/world-depth', 'veritas/world', 'veritas/world-depth'].map(image));
  maps.forEach((name, i) => upload(name, pictures[i]));

  return {
    /** The size of the canvas in its own pixels, and the part of each world's picture that fills it. */
    size(w, h, fits) {
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.size, w, h); gl.uniform1f(u.ratio, w / h); gl.uniform1f(u.turned, w > h ? 1 : 0);
      fits.forEach((fit, i) => gl.uniform4f(u[`fit${i}`], ...fit));
    },
    words(world, sheet) { upload(`words${world}`, sheet); },
    draw({ clock, lens, tilt, outer, inner, night }) {
      if (outer === 2 || inner === 2) upload('world2', night);
      gl.uniform1f(u.time, clock); gl.uniform1f(u.radius, lens.r);
      gl.uniform2f(u.lens, lens.x, lens.y); gl.uniform2f(u.tilt, tilt.x, tilt.y);
      gl.uniform1i(u.outer, outer); gl.uniform1i(u.inner, inner);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
