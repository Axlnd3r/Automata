// Coordinates follow the supplied drawing. Each knot gives x, y, relief and stroke radius.
type Knot = [number, number, number, number];
type Stroke = { knots: Knot[]; loop?: boolean };

function lids(): Stroke[] {
  const strokes: Stroke[] = [
    {
      loop: true,
      knots: [
        [23, 164, -9, 5],
        [44, 157, -6, 8],
        [73, 142, -2, 8.7],
        [119, 108, 0, 9],
        [165, 86, -4, 9.6],
        [211, 75, -9, 9.6],
        [246, 75, -12, 9.3],
        [288, 83, -9, 9.2],
        [332, 106, -5, 9.2],
        [372, 144, -3, 8.6],
        [404, 164, -5, 8],
        [428, 174, -9, 5],
        [407, 188, -6, 8.5],
        [379, 213, -3, 9.2],
        [351, 242, -2, 9.4],
        [319, 266, -6, 9.8],
        [274, 285, -10, 10],
        [222, 290, -13, 10],
        [173, 285, -11, 10],
        [130, 268, -8, 9.6],
        [96, 240, -4, 9.3],
        [68, 205, 0, 8.7],
        [45, 182, -4, 8],
      ],
    },
  ];
  const lash = (x: number, y: number, z: number, dx: number, dy: number) => {
    strokes.push({
      knots: [
        [x, y, z, 6.3],
        [x + dx * 0.56, y + dy * 0.35, z + 1, 5.4],
        [x + dx * 0.9, y + dy * 0.75, z + 4, 3.2],
        [x + dx, y + dy, z + 7, 1.4],
        [x + dx, y + dy + Math.sign(dy), z + 7, 0],
      ],
    });
  };
  lash(59, 151, -5, -14, -22);
  lash(105, 118, -1, -14, -24);
  lash(148, 93, -3, -12, -26);
  lash(191, 79, -8, -6, -26);
  lash(293, 86, -9, 11, -22);
  lash(337, 110, -5, 12, -22);
  lash(373, 145, -4, 15, -21);
  lash(405, 165, -6, 14, -21);
  lash(424, 174, -9, 8, -10);
  lash(75, 214, -1, -22, 22);
  lash(109, 253, -5, -19, 19);
  lash(146, 276, -10, -12, 24);
  lash(306, 273, -8, 11, 24);
  lash(350, 244, -3, 19, 21);
  lash(391, 201, -5, 17, 22);
  return strokes;
}

function palm(): Stroke[] {
  const strokes: Stroke[] = [
    {
      knots: [
        [168, 310, 10, 0],
        [168, 306, 10, 6],
        [170, 290, 14, 7],
        [175, 266, 15, 7],
        [182, 259, 15, 7.5],
        [171, 241, 16, 7.5],
        [165, 219, 16, 7.5],
        [165, 192, 16, 7],
        [164, 164, 16, 7],
        [159, 139, 16, 7],
        [159, 126, 17, 7],
        [166, 119, 17, 7],
        [177, 119, 18, 6.5],
        [186, 127, 18, 6.5],
        [193, 138, 18, 5],
        [194, 140, 18, 0],
      ],
    },
    {
      knots: [
        [186, 127, 18, 6],
        [184, 114, 18, 6.5],
        [192, 106, 18, 7],
        [204, 107, 18, 7],
        [213, 115, 18, 6.5],
        [222, 128, 18, 5],
        [224, 131, 18, 0],
      ],
    },
    {
      knots: [
        [213, 114, 18, 6],
        [215, 103, 17, 6.5],
        [224, 98, 17, 7],
        [234, 99, 17, 7],
        [243, 110, 17, 6.5],
        [249, 124, 17, 5],
        [250, 126, 17, 0],
      ],
    },
    {
      knots: [
        [245, 113, 15, 6],
        [245, 85, 15, 7.4],
        [244, 54, 16, 7.5],
        [246, 37, 16, 7.4],
        [251, 27, 16, 7.5],
        [260, 25, 16, 7.5],
        [267, 31, 16, 7.5],
        [269, 48, 16, 7.4],
        [270, 91, 16, 7.2],
        [274, 124, 16, 7.4],
        [278, 152, 16, 7.5],
        [278, 190, 16, 7.5],
        [276, 229, 16, 7.5],
        [271, 249, 15, 7.5],
        [265, 260, 14, 7.5],
        [275, 267, 14, 7],
        [281, 287, 12, 7],
        [285, 305, 10, 6],
        [285, 309, 10, 0],
      ],
    },
    {
      knots: [
        [170, 267, 18, 6],
        [194, 268, 20, 7.4],
        [235, 268, 20, 7.4],
        [278, 267, 18, 6],
      ],
    },
    {
      knots: [
        [168, 287, 16, 7],
        [190, 287, 18, 7.8],
        [237, 288, 18, 7.8],
        [282, 287, 16, 7],
      ],
    },
    {
      loop: true,
      knots: [
        [166, 193, 27, 5],
        [182, 177, 29, 6.4],
        [202, 162, 31, 6.2],
        [223, 157, 32, 6.2],
        [245, 162, 31, 6.2],
        [265, 177, 29, 6.4],
        [277, 193, 27, 5.5],
        [264, 209, 30, 6],
        [245, 223, 32, 6.2],
        [222, 229, 33, 6.2],
        [201, 225, 32, 6.2],
        [182, 211, 30, 6],
      ],
    },
  ];
  for (const [x, y, dx, dy] of [
    [182, 177, -6, -15],
    [201, 163, -6, -14],
    [243, 162, 5, -16],
    [263, 177, 7, -14],
    [193, 220, -5, 14],
    [222, 229, 1, 16],
    [251, 220, 7, 14],
  ]) {
    strokes.push({
      knots: [
        [x, y, 30, 4.3],
        [x + dx * 0.75, y + dy * 0.6, 32, 3],
        [x + dx, y + dy, 34, 0],
      ],
    });
  }
  for (const [r, t, z] of [
    [22.8, 4.1, 34],
    [9.3, 3.7, 39],
  ]) {
    const ring: Knot[] = [];
    for (let i = 0; i < 24; i++) {
      const angle = (i * Math.PI) / 12;
      ring.push([222 + r * Math.cos(angle), 193 + r * Math.sin(angle), z, t]);
    }
    strokes.push({ loop: true, knots: ring });
  }
  return strokes;
}

// Close exposed stroke ends with a short dome, preserving the pointed tips in the drawing.
function cap([x, y, z, r]: Knot, neighbor: Knot) {
  const rings: Knot[] = [];
  if (!r) return rings;
  const dx = x - neighbor[0],
    dy = y - neighbor[1],
    dz = z - neighbor[2];
  const length = Math.hypot(dx, dy, dz);
  for (let i = 1; i <= 5; i++) {
    const angle = (i * Math.PI) / 10;
    const d = (0.55 * r * Math.sin(angle)) / length;
    rings.push([x + d * dx, y + d * dy, z + d * dz, i === 5 ? 0 : r * Math.cos(angle)]);
  }
  return rings;
}

function samples({ knots, loop }: Stroke) {
  const result: Knot[] = [];
  const at = (i: number) =>
    knots[loop ? (i + knots.length) % knots.length : Math.max(0, Math.min(i, knots.length - 1))];
  for (let i = 0; i < knots.length - (loop ? 0 : 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const count = Math.max(5, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2.4));
    for (let s = 0; s < count; s++) {
      const t = s / count;
      const coord = (k: number) =>
        b[k] +
        0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])));
      result.push([coord(0), coord(1), coord(2), Math.max(0, coord(3))]);
    }
  }
  if (!loop) {
    const last = knots[knots.length - 1];
    result.unshift(...cap(result[0], result[1]).reverse());
    result.push(last, ...cap(last, result[result.length - 1]));
  }
  return result;
}

/** Sweep a rounded metal section along each stroke, retaining the gaps in the drawing. */
export function sculpture() {
  const vertices: number[] = [];
  const indices: number[] = [];
  const sides = 32;
  const strokes = [...lids(), ...palm()];
  for (const stroke of strokes) {
    const path = samples(stroke);
    const base = vertices.length / 6;
    const n = path.length;
    for (let i = 0; i < n; i++) {
      const [x, y, z, r] = path[i];
      const prev = path[i - 1] ?? (stroke.loop ? path[n - 1] : path[0]);
      const next = path[i + 1] ?? (stroke.loop ? path[0] : path[n - 1]);
      const dx = next[0] - prev[0],
        dy = prev[1] - next[1],
        dz = next[2] - prev[2];
      const planar = Math.hypot(dx, dy) || 1;
      const length = Math.hypot(dx, dy, dz) || 1;
      const slope = (next[3] - prev[3]) / length;
      for (let j = 0; j < sides; j++) {
        const angle = (j * Math.PI * 2) / sides,
          u = Math.cos(angle),
          v = Math.sin(angle);
        const ax = -dy / planar,
          ay = dx / planar;
        const bx = (-dx * dz) / (planar * length),
          by = (-dy * dz) / (planar * length),
          bz = planar / length;
        const depth = 1.42;
        const nx = ax * u + (bx * v) / depth,
          ny = ay * u + (by * v) / depth,
          nz = (bz * v) / depth;
        vertices.push(
          x - 225 + r * (ax * u + bx * v * depth),
          165 - y + r * (ay * u + by * v * depth),
          z - 10 + r * bz * v * depth,
          nx - (slope * dx) / length,
          ny - (slope * dy) / length,
          nz - (slope * dz) / length,
        );
        if (i === n - 1 && !stroke.loop) continue;
        const a = base + i * sides,
          b = base + ((i + 1) % n) * sides,
          k = (j + 1) % sides;
        // A zero-radius ring needs only one triangle per side.
        if (r > 0) indices.push(a + j, a + k, b + j);
        if (next[3] > 0) indices.push(b + j, a + k, b + k);
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}
