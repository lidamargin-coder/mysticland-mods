// Парящие кристаллы и кубики на первом экране: тот же свет, что и в лаунчере (src-next/render3d.h),
// только считает его видеокарта.
(function () {
  'use strict';
  var cv = document.getElementById('scene');
  if (!cv) return;
  var gl = cv.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl) return;  // без WebGL остаётся просто оранжевое свечение
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var VS = [
    'attribute vec3 aPos; attribute vec3 aNormal; attribute vec2 aEdge;',
    'uniform mat3 uRot; uniform vec3 uShift; uniform vec2 uView; uniform float uSize;',
    'varying vec3 vWorld; varying vec3 vLocal; varying vec3 vNormal; varying vec2 vEdge;',
    'void main() {',
    '  vec3 p = uRot * (aPos * uSize);',
    '  vWorld = p; vLocal = aPos; vNormal = uRot * aNormal; vEdge = aEdge;',
    '  vec3 q = p + uShift;',
    '  float dist = 1400.0;',
    '  float k = dist / (dist - q.z);',
    '  gl_Position = vec4(q.xy * k / (uView * 0.5), -q.z / 1000.0, 1.0);',
    '}'
  ].join('\n');

  var FS = [
    'precision highp float;',
    'uniform mat3 uRot; uniform vec3 uColor; uniform float uCube; uniform float uSize;',
    'varying vec3 vWorld; varying vec3 vLocal; varying vec3 vNormal; varying vec2 vEdge;',
    'void main() {',
    '  vec3 N = normalize(vNormal);',
    '  float bevel = 0.0;',
    '  if (uCube > 0.5) {',                       // кубик: нормаль как у скруглённого бруска
    '    float e = 0.72, rr = e * 0.22;',
    '    vec3 q = sign(vLocal) * max(abs(vLocal) - (e - rr), 0.0);',
    '    if (dot(q, q) > 1e-8) N = normalize(uRot * q);',
    '  } else {',                                 // кристалл гранёный, кромки чуть ловят свет
    '    bevel = 1.0 - smoothstep(0.0, 0.07, min(vEdge.x, vEdge.y));',
    '  }',
    '  vec3 P = vWorld;',
    '  vec3 V = normalize(vec3(0.0, 0.0, 1400.0) - P);',
    '  vec3 L = normalize(vec3(-2.2, 2.6, 2.8) * uSize - P);',
    '  vec3 H = normalize(L + V);',
    '  float ndl = max(0.0, dot(N, L)), ndv = max(0.05, dot(N, V)), ndh = max(0.0, dot(N, H));',
    '  float spec = pow(ndh, 70.0) * 0.8 + pow(ndh, 9.0) * 0.16;',
    '  float fres = pow(1.0 - min(ndv, 1.0), 3.0);',
    '  vec3 R = N * (2.0 * ndv) - V;',
    '  vec3 dr = R - normalize(vec3(-0.55, 0.55, 0.62));',
    '  float soft = exp(-5.0 * dot(dr, dr));',
    '  float band = 1.0 - smoothstep(0.0, 0.3, abs(R.y + 0.3));',
    '  float back = max(0.0, dot(N, normalize(vec3(0.85, -0.45, -0.15))));',
    '  float height = clamp((P.y + uSize) / (2.0 * uSize), 0.0, 1.0);',
    '  vec3 col = uColor * (0.07 + 0.17 * height + ndl * (0.3 + 0.72 * ndl));',
    '  if (uCube < 0.5) col += uColor * 0.3 * clamp(1.0 - abs(vLocal.y), 0.0, 1.0);',
    '  col += vec3(1.0, 0.9, 0.8) * (spec + soft * 0.28 + bevel * (0.06 + 0.3 * ndl));',
    '  col += vec3(1.0, 0.52, 0.16) * (band * 0.09 + fres * 0.5 + back * back * 0.42);',
    '  col = mix(col, 0.72 + 0.28 * (1.0 - exp(-(col - 0.72) / 0.28)), step(0.72, col));',
    '  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);

  var loc = {
    aPos: gl.getAttribLocation(prog, 'aPos'), aNormal: gl.getAttribLocation(prog, 'aNormal'), aEdge: gl.getAttribLocation(prog, 'aEdge')
  };
  ['uRot', 'uShift', 'uView', 'uSize', 'uColor', 'uCube'].forEach(function (n) { loc[n] = gl.getUniformLocation(prog, n); });

  // ---------- сетки ----------
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function mesh(faces) {
    var data = [];
    faces.forEach(function (f) {
      var n = cross(sub(f[1], f[0]), sub(f[2], f[0]));
      var l = Math.hypot(n[0], n[1], n[2]) || 1;
      n = [n[0] / l, n[1] / l, n[2] / l];
      var mid = [(f[0][0] + f[1][0] + f[2][0]) / 3, (f[0][1] + f[1][1] + f[2][1]) / 3, (f[0][2] + f[1][2] + f[2][2]) / 3];
      if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) n = [-n[0], -n[1], -n[2]];  // фигуры выпуклые
      // aEdge — расстояние до внешних кромок грани (для четырёхугольника диагональ кромкой не считается)
      var tris = f.length === 3
        ? [[f[0], [1, 0]], [f[1], [0, 1]], [f[2], [0, 0]]]
        : [[f[0], [0, 0]], [f[1], [1, 0]], [f[2], [1, 1]], [f[0], [0, 0]], [f[2], [1, 1]], [f[3], [0, 1]]];
      tris.forEach(function (v) { data.push(v[0][0], v[0][1], v[0][2], n[0], n[1], n[2], v[1][0], v[1][1], f.length); });
    });
    // кромки: у треугольника это барицентрические расстояния, у четырёхугольника — расстояние до краёв квадрата
    var out = [];
    for (var i = 0; i < data.length; i += 9) {
      out.push(data[i], data[i + 1], data[i + 2], data[i + 3], data[i + 4], data[i + 5], data[i + 6], data[i + 7], data[i + 8]);
    }
    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
    return { buf: buf, count: out.length / 9 };
  }

  function crystalFaces() {
    var f = [], R = 0.46, hy = 0.52, top = [0, 1, 0], bot = [0, -1, 0];
    for (var i = 0; i < 6; i++) {
      var a0 = i * Math.PI / 3, a1 = (i + 1) * Math.PI / 3;
      var u0 = [R * Math.cos(a0), hy, R * Math.sin(a0)], u1 = [R * Math.cos(a1), hy, R * Math.sin(a1)];
      var l0 = [u0[0], -hy, u0[2]], l1 = [u1[0], -hy, u1[2]];
      f.push([u0, u1, top], [l0, l1, u1, u0], [l1, l0, bot]);
    }
    return f;
  }
  function cubeFaces() {
    var e = 0.72;
    var p = [[-e, -e, -e], [e, -e, -e], [e, e, -e], [-e, e, -e], [-e, -e, e], [e, -e, e], [e, e, e], [-e, e, e]];
    return [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 7, 3], [5, 1, 2, 6], [7, 6, 2, 3], [0, 1, 5, 4]]
      .map(function (q) { return q.map(function (i) { return p[i]; }); });
  }
  var crystal = mesh(crystalFaces()), cube = mesh(cubeFaces());

  var ORANGE = [1.0, 0.478, 0.102], GREY = [0.298, 0.298, 0.329];
  // x, y — доли половины ширины и высоты сцены; size — доля высоты
  var SHAPES = [
    { m: crystal, x: -0.58, y: -0.34, size: 0.17, color: GREY, rx: 0.16, ry: 1.3, spin: 0.28, phase: 1 },
    { m: crystal, x: 0.62, y: -0.30, size: 0.19, color: GREY, rx: 0.16, ry: 2.6, spin: 0.24, phase: 2.6 },
    { m: crystal, x: 0.02, y: 0.02, size: 0.40, color: ORANGE, rx: 0.16, ry: 0.4, spin: 0.28, phase: 0.4 },
    { m: cube, x: 0.66, y: 0.56, size: 0.095, color: ORANGE, rx: 0.55, ry: 1.9, spin: 0.22, phase: 1.9 },
    { m: cube, x: -0.64, y: 0.48, size: 0.065, color: GREY, rx: 0.55, ry: 0.7, spin: 0.22, phase: 0.7 }
  ];

  function rotation(rx, ry, rz) {  // как в лаунчере: сначала вокруг Y, потом X, потом Z
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    function apply(p) {
      var x = p[0] * cy + p[2] * sy, y = p[1], z = -p[0] * sy + p[2] * cy;
      var y2 = y * cx - z * sx, z2 = y * sx + z * cx;
      return [x * cz - y2 * sz, x * sz + y2 * cz, z2];
    }
    return new Float32Array([].concat(apply([1, 0, 0]), apply([0, 1, 0]), apply([0, 0, 1])));
  }

  var W = 1, H = 1, mx = 0, my = 0, tx = 0, ty = 0;
  function resize() {
    var r = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, r.width); H = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    gl.viewport(0, 0, cv.width, cv.height);
  }

  function draw(t) {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform2f(loc.uView, W, H);
    tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05;
    var unit = Math.min(H, W * 1.1);
    SHAPES.forEach(function (s) {
      var size = s.size * unit;
      var bob = Math.sin(t * 1.1 + s.phase * 3) * size * 0.09;
      var cubeShape = s.m === cube;
      var rx = cubeShape ? s.rx + 0.16 * Math.sin(t * 0.5 + s.phase) : s.rx;
      var rz = cubeShape ? 0.1 * Math.sin(t * 0.37 + s.phase * 2) : 0.04 * Math.sin(t * 0.6 + s.phase);
      gl.bindBuffer(gl.ARRAY_BUFFER, s.m.buf);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 36, 0);
      gl.enableVertexAttribArray(loc.aNormal);
      gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 36, 12);
      gl.enableVertexAttribArray(loc.aEdge);
      gl.vertexAttribPointer(loc.aEdge, 2, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix3fv(loc.uRot, false, rotation(rx + ty * 0.12, s.ry + t * s.spin + tx * 0.25, rz));
      gl.uniform3f(loc.uShift, s.x * W / 2 + tx * size * 0.12, s.y * H / 2 - bob - ty * size * 0.12, 0);
      gl.uniform1f(loc.uSize, size);
      gl.uniform3f(loc.uColor, s.color[0], s.color[1], s.color[2]);
      gl.uniform1f(loc.uCube, cubeShape ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, s.m.count);
    });
  }

  var running = false, visible = true, t0 = performance.now();
  function frame(now) {
    if (!running) return;
    draw((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  function start() { if (!reduce && !running && visible && !document.hidden) { running = true; requestAnimationFrame(frame); } }
  function stop() { running = false; }

  window.addEventListener('resize', function () { resize(); draw((performance.now() - t0) / 1000); });
  window.addEventListener('pointermove', function (e) { mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1; });
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { visible = e[0].isIntersecting; visible ? start() : stop(); }).observe(cv);
  }
  resize();
  draw(0);
  start();
})();
