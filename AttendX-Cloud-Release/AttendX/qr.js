// Small, dependency-free QR encoder: Version 1-L, byte mode (up to 17 bytes).
// AttendX uses short opaque student tokens, so this capacity is sufficient.
(function (global) {
  function gfMul(x, y) {
    let z = 0;
    for (let i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      if (((y >>> i) & 1) !== 0) z ^= x;
    }
    return z;
  }
  function rsDiv(data) {
    let gen = [1],
      root = 1;
    for (let i = 0; i < 7; i++) {
      let next = Array(gen.length + 1).fill(0);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= gfMul(gen[j], root);
      }
      gen = next;
      root = gfMul(root, 2);
    }
    let res = data.concat(Array(7).fill(0));
    for (let i = 0; i < data.length; i++) {
      let factor = res[i];
      if (factor)
        for (let j = 0; j < gen.length; j++)
          res[i + j] ^= gfMul(gen[j], factor);
    }
    return res.slice(data.length);
  }
  function makeMatrix(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    if (bytes.length > 17)
      throw new Error("QR text is too long (maximum 17 UTF-8 bytes).");
    let bits = [];
    const put = (v, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
    };
    put(4, 4);
    put(bytes.length, 8);
    bytes.forEach((b) => put(b, 8));
    for (let i = 0; i < Math.min(4, 152 - bits.length); i++) bits.push(0);
    while (bits.length % 8) bits.push(0);
    let data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      data.push(v);
    }
    for (let pad = 0; data.length < 19; pad++) data.push(pad % 2 ? 0x11 : 0xec);
    let code = data.concat(rsDiv(data));
    const n = 21,
      m = Array.from({ length: n }, () => Array(n).fill(null));
    function set(x, y, v) {
      if (x >= 0 && x < n && y >= 0 && y < n) m[y][x] = !!v;
    }
    function finder(x0, y0) {
      for (let dy = -1; dy <= 7; dy++)
        for (let dx = -1; dx <= 7; dx++) {
          let x = x0 + dx,
            y = y0 + dy;
          if (x < 0 || y < 0 || x >= n || y >= n) continue;
          let inside = dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6;
          let dark =
            inside &&
            (dx === 0 ||
              dx === 6 ||
              dy === 0 ||
              dy === 6 ||
              (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4));
          set(x, y, dark);
        }
    }
    finder(0, 0);
    finder(14, 0);
    finder(0, 14);
    for (let i = 8; i < 13; i++) {
      set(i, 6, i % 2 === 0);
      set(6, i, i % 2 === 0);
    }
    // Reserve format-information cells.
    for (let i = 0; i <= 5; i++) set(8, i, false);
    set(8, 7, false);
    set(8, 8, false);
    set(7, 8, false);
    for (let i = 9; i < 15; i++) set(14 - i, 8, false);
    for (let i = 0; i < 8; i++) set(20 - i, 8, false);
    for (let i = 8; i < 15; i++) set(8, 21 - 15 + i, false);
    set(8, 13, true);
    let bitIndex = 0,
      up = true;
    for (let right = 20; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) {
        let y = up ? n - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          let x = right - j;
          if (m[y][x] !== null) continue;
          let b =
            bitIndex < code.length * 8
              ? (code[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1
              : 0;
          bitIndex++;
          if ((x + y) % 2 === 0) b ^= 1;
          set(x, y, b);
        }
      }
      up = !up;
    }
    // Format: error correction L (01), mask 0.
    let d = (1 << 3) | 0,
      rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    let fmt = ((d << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) set(8, i, ((fmt >>> i) & 1) !== 0);
    set(8, 7, ((fmt >>> 6) & 1) !== 0);
    set(8, 8, ((fmt >>> 7) & 1) !== 0);
    set(7, 8, ((fmt >>> 8) & 1) !== 0);
    for (let i = 9; i < 15; i++) set(14 - i, 8, ((fmt >>> i) & 1) !== 0);
    for (let i = 0; i < 8; i++) set(20 - i, 8, ((fmt >>> i) & 1) !== 0);
    for (let i = 8; i < 15; i++) set(8, 21 - 15 + i, ((fmt >>> i) & 1) !== 0);
    set(8, 13, true);
    return m;
  }
  global.AttendXQR = {
    matrix: makeMatrix,
    draw: function (target, text, scale) {
      let m = makeMatrix(text),
        n = m.length,
        quiet = 4,
        unit = scale || 6,
        size = (n + quiet * 2) * unit;
      let c = document.createElement("canvas");
      c.width = c.height = size;
      let ctx = c.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = "#111";
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (m[y][x])
            ctx.fillRect((x + quiet) * unit, (y + quiet) * unit, unit, unit);
      target.innerHTML = "";
      target.appendChild(c);
      return c;
    },
  };
})(window);
