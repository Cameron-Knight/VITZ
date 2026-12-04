/* Real 3D toy dolphins for the snow globe, drawn with WebGL.
   Model: "Cute Dolphin" by MMSMAR, CC BY 4.0 (see dolphin_model.js). Falls back to 2D if WebGL is missing. */
(function (root) {
  'use strict';
  let gl, prog, buf, ibuf, count, loc = {}, W, H;

  const VS = [
    'attribute vec3 aPos; attribute vec3 aNor; attribute float aOcc; attribute float aEye;',
    'uniform mat3 uRot; uniform vec2 uCenter; uniform float uScale; uniform vec2 uRes; uniform float uDepth;',
    'varying vec3 vN; varying float vOcc; varying float vEye;',
    'void main() {',
    '  vec3 p = uRot * aPos;',
    '  vN = uRot * aNor; vOcc = aOcc; vEye = aEye;',
    '  vec2 px = uCenter + vec2(p.x, -p.y) * uScale;',
    '  vec2 c = px / uRes * 2.0 - 1.0;',
    '  gl_Position = vec4(c.x, -c.y, uDepth - p.z * 0.08, 1.0);',
    '}'
  ].join('\n');

  // molded plastic: lighter back, deeper belly, a hard specular hot spot and a soft rim
  const FS = [
    'precision mediump float;',
    'uniform vec3 uCol; uniform vec3 uDark; uniform float uAlpha; uniform float uNight; uniform vec3 uFogCol; uniform float uFog;',
    'varying vec3 vN; varying float vOcc; varying float vEye;',
    'void main() {',
    '  vec3 n = normalize(vN);',
    '  if (n.z < 0.0) n = -n;',
    '  vec3 L = normalize(vec3(-0.45, 0.75, 0.55));',
    '  vec3 Hh = normalize(L + vec3(0.0, 0.0, 1.0));',
    '  float lam = max(dot(n, L), 0.0);',
    '  float spec = pow(max(dot(n, Hh), 0.0), 60.0);',
    '  float rim = pow(1.0 - n.z, 2.5);',
    '  vec3 base = mix(uDark, uCol, smoothstep(-0.5, 0.5, n.y));',
    '  vec3 col = base * (0.72 + 0.45 * lam) * (0.82 + 0.18 * vOcc) + vec3(0.9) * spec + vec3(1.0) * rim * 0.18;',
    '  if (vEye > 0.5) col = vec3(0.05, 0.07, 0.09) + vec3(1.0) * spec * 1.4;',
    '  col *= mix(1.0, 0.8, uNight);',
    '  col = mix(col, uFogCol, uFog);', // far toys fade toward the back wall, like air in a real box
    '  gl_FragColor = vec4(col, uAlpha);',
    '}'
  ].join('\n');

  function sh(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function b64(str, Type) {
    const bin = atob(str), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function hex(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255]; }

  // rotation: roll about the long axis, then turn to face left/right, then tip the nose up/down
  function rot(tilt, yaw, roll) {
    const cz = Math.cos(tilt), sz = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(roll), sx = Math.sin(roll);
    const Rz = [cz, sz, 0, -sz, cz, 0, 0, 0, 1];
    const Ry = [cy, 0, -sy, 0, 1, 0, sy, 0, cy];
    const Rx = [1, 0, 0, 0, cx, sx, 0, -sx, cx];
    return mul(Rz, mul(Ry, Rx));
  }
  function mul(a, b) { // column-major 3x3
    const o = new Array(9);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2];
    return o;
  }

  root.VitzDolphin3D = {
    /** Returns false (and the scene keeps its 2D dolphins) if WebGL or the model is unavailable. */
    init(canvas) {
      try {
        const m = root.VITZ_DOLPHIN;
        if (!m) return false;
        gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: false, antialias: true }) || canvas.getContext('experimental-webgl');
        if (!gl) return false;
        W = canvas.width; H = canvas.height;
        prog = gl.createProgram();
        gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(prog);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
        gl.useProgram(prog);
        buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, b64(m.verts, Float32Array), gl.STATIC_DRAW);
        ibuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, b64(m.indices, Uint16Array), gl.STATIC_DRAW);
        count = m.count;
        const a = (n, size, off) => { const l = gl.getAttribLocation(prog, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 32, off); };
        a('aPos', 3, 0); a('aNor', 3, 12); a('aOcc', 1, 24); a('aEye', 1, 28);
        ['uRot', 'uCenter', 'uScale', 'uRes', 'uDepth', 'uCol', 'uDark', 'uAlpha', 'uNight', 'uFogCol', 'uFog'].forEach((n) => { loc[n] = gl.getUniformLocation(prog, n); });
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.enable(gl.SCISSOR_TEST);
        return true;
      } catch (e) {
        if (root.console) console.warn('3D dolphins unavailable, using 2D', e);
        gl = null; return false;
      }
    },
    clear() { if (gl) { gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); } },
    /** toys: scene state; P: box projection; box: front opening (only the inside of the box is drawn) */
    draw(toys, P, box, alpha, night, fogHex) {
      if (!gl) return;
      gl.viewport(0, 0, W, H);
      gl.scissor(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (alpha <= 0.01) return;
      gl.scissor(box.x0, H - box.y1, box.x1 - box.x0, box.y1 - box.y0);
      gl.uniform3fv(loc.uFogCol, hex(fogHex || '#1f5d5e'));
      gl.uniform2f(loc.uRes, W, H); gl.uniform1f(loc.uAlpha, alpha); gl.uniform1f(loc.uNight, night ? 1 : 0);
      toys.forEach((t) => {
        const p = P(t.u, t.v, t.z);
        const yaw = (1 - t.flip) / 2 * Math.PI; // flip 1 faces right, -1 faces left, turning through 3D in between
        gl.uniformMatrix3fv(loc.uRot, false, rot(t.a + Math.sin(t.phase) * 0.08, yaw, Math.sin(t.phase * 0.7) * 0.35));
        gl.uniform2f(loc.uCenter, p.x, p.y);
        gl.uniform1f(loc.uScale, t.size * p.s);
        gl.uniform1f(loc.uDepth, 0.1 + t.z * 0.8);
        gl.uniform1f(loc.uFog, t.z * 0.45);
        gl.uniform3fv(loc.uCol, hex(t.col.c)); gl.uniform3fv(loc.uDark, hex(t.col.d));
        gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      });
    }
  };
})(this);
