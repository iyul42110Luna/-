// Voxel models for everything Rudolph can blow up. Each builder works on an nx*ny*nz grid of 0.5-unit
// cells (i along x, j up, k along z; the camera sees the +x and +z faces best) and returns
// {i, j, k, color, glow} cells. Pure and deterministic for a given seed.

/** @typedef {keyof typeof KINDS} Kind */

export const KINDS = {
  robotArm: { nx: 6, ny: 6, nz: 4 },
  machine: { nx: 4, ny: 5, nz: 3 },
  conveyor: { nx: 9, ny: 3, nz: 4 },
  giftPile: { nx: 5, ny: 5, nz: 5 },
  teddy: { nx: 5, ny: 7, nz: 4 },
  train: { nx: 7, ny: 4, nz: 3 },
  robot: { nx: 4, ny: 6, nz: 3 },
  castle: { nx: 5, ny: 5, nz: 5 },
  sleigh: { nx: 6, ny: 3, nz: 4 },
  crane: { nx: 3, ny: 7, nz: 3 },
  bellCrate: { nx: 3, ny: 3, nz: 3 },
  server: { nx: 3, ny: 6, nz: 2 },
  monitors: { nx: 6, ny: 4, nz: 2 },
  printer: { nx: 4, ny: 3, nz: 4 },
  freezer: { nx: 5, ny: 6, nz: 4 },
  cargo: { nx: 5, ny: 4, nz: 4 },
  guard: { nx: 4, ny: 5, nz: 3 },
};

const C = {
  bodyA: 0xffedcf, bodyB: 0x9ed4bc, window: 0xffdf88,
  red: 0xc62828, darkRed: 0x8e1b1b, green: 0x2e7d32, blue: 0x1565c0, purple: 0x8e24aa,
  gold: 0xffc107, ribbon: 0xffd54f, black: 0x212121, steel: 0x37474f, grey: 0x90a4ae,
  brown: 0x8d5524, tan: 0xd7b98e, wood: 0x8d6e63, darkWood: 0x6d4c41,
  white: 0xeceff1, paper: 0xffffff, yellow: 0xfbc02d, orange: 0xef6c00,
  rack: 0x216053, ledGreen: 0x00e676, ledBlue: 0x40c4ff, screenA: 0x29b6f6, screenB: 0x4fc3f7,
};

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function grid(nx, ny, nz) {
  const cells = new Map();
  const inside = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz;
  return {
    fill(i0, i1, j0, j1, k0, k1, color, glow = false) {
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) {
        if (inside(i, j, k)) cells.set(`${i},${j},${k}`, { i, j, k, color, glow });
      }
    },
    set(i, j, k, color, glow = false) { if (inside(i, j, k)) cells.set(`${i},${j},${k}`, { i, j, k, color, glow }); },
    clear(i0, i1, j0, j1, k0, k1) {
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) cells.delete(`${i},${j},${k}`);
    },
    out: () => [...cells.values()].sort((a, b) => a.i - b.i || a.j - b.j || a.k - b.k),
  };
}

const BUILD = {
  robotArm(g) {
    g.fill(0, 3, 0, 0, 0, 3, C.steel);
    g.fill(1, 2, 1, 2, 1, 2, C.orange);
    g.fill(1, 1, 3, 4, 1, 2, C.orange);
    g.fill(1, 1, 4, 4, 0, 3, C.steel);
    g.fill(2, 4, 4, 4, 1, 2, C.orange);
    g.fill(4, 4, 3, 3, 1, 2, C.grey);
    for (const i of [3, 5]) g.fill(i, i, 2, 2, 1, 2, C.steel);
  },
  conveyor(g, nx, ny, nz, accent) {
    const mid = Math.floor(nx / 2);
    g.fill(0, nx - 1, ny - 1, ny - 1, 1, nz - 2, 0xc4d9d7);
    for (const k of [0, nz - 1]) {
      g.fill(0, nx - 1, ny - 1, ny - 1, k, k, accent);
      g.fill(mid, mid, 0, ny - 2, k, k, C.bodyA);
      g.set(mid, ny - 1, k, C.gold);
    }
  },

  machine(g, nx, ny, nz, accent) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      let color = j === 0 ? 0x205648 : i === nx - 1 ? C.bodyB : C.bodyA;
      let glow = false;
      if (j === ny - 1) color = i === Math.floor(nx / 2) ? C.gold : accent;
      else if (j === Math.floor(ny / 2) && k === nz - 1 && i % 2 === 1) { color = C.window; glow = true; }
      g.set(i, j, k, color, glow);
    }
  },

  giftPile(g, nx, ny, nz, _accent, r) {
    const palette = [C.red, C.green, C.blue, C.purple, 0xd81b60, 0x00897b];
    const gift = (i0, j0, k0, s) => {
      const col = palette[Math.floor(r() * palette.length)];
      g.fill(i0, i0 + s - 1, j0, j0 + s - 1, k0, k0 + s - 1, col);
      if (s >= 2) {
        // ribbon cross over the top and down the visible faces
        g.fill(i0, i0 + s - 1, j0 + s - 1, j0 + s - 1, k0 + s - 1, k0 + s - 1, C.ribbon);
        g.fill(i0 + s - 1, i0 + s - 1, j0, j0 + s - 1, k0 + s - 1, k0 + s - 1, C.ribbon);
      } else if (r() < 0.5) {
        g.set(i0, j0, k0, C.ribbon);
      }
    };
    gift(0, 0, 0, 2); gift(2, 0, 0, 2); gift(0, 0, 2, 2); gift(2, 0, 2, 2);
    gift(4, 0, 0, 1); gift(4, 0, 3, 1); gift(1, 0, 4, 1); gift(3, 0, 4, 1);
    gift(1, 2, 1, 2); gift(3, 2, 3, 2);
    gift(2, 4, 2, 1);
  },

  teddy(g) {
    g.fill(0, 1, 0, 1, 0, 3, C.brown); // legs
    g.fill(3, 4, 0, 1, 0, 3, C.brown);
    g.fill(0, 4, 2, 4, 0, 3, C.brown); // body
    g.fill(1, 3, 1, 3, 3, 3, C.tan); // belly
    g.fill(1, 3, 4, 4, 3, 3, C.red); // bow
    g.set(2, 4, 3, C.darkRed);
    g.fill(1, 3, 5, 6, 0, 3, C.brown); // head
    g.set(0, 6, 1, C.brown); g.set(0, 6, 2, C.brown); // ears
    g.set(4, 6, 1, C.brown); g.set(4, 6, 2, C.brown);
    g.set(2, 5, 3, C.tan); // muzzle
    g.set(1, 6, 3, C.black); g.set(3, 6, 3, C.black); // eyes
  },

  train(g) {
    for (const i of [0, 2, 4, 6]) { g.set(i, 0, 0, C.black); g.set(i, 0, 2, C.black); }
    g.fill(0, 6, 1, 1, 0, 2, C.steel); // chassis
    g.fill(0, 2, 2, 2, 0, 2, C.green); // car
    g.fill(0, 2, 3, 3, 1, 1, C.gold);
    g.fill(4, 6, 2, 2, 0, 2, C.red); // boiler
    g.fill(3, 4, 2, 3, 0, 2, C.red); // cab
    g.set(3, 3, 2, C.window, true);
    g.set(6, 3, 1, C.black); // chimney
    g.set(6, 2, 1, C.window, true); // headlight
  },

  robot(g) {
    g.fill(0, 0, 0, 1, 1, 2, C.grey); // legs
    g.fill(3, 3, 0, 1, 1, 2, C.grey);
    g.fill(0, 3, 2, 4, 1, 2, C.grey); // body
    g.set(1, 3, 2, C.red); g.set(2, 3, 2, C.blue); // chest panel
    g.fill(1, 2, 5, 5, 1, 2, C.grey); // head
    g.set(1, 5, 2, C.window, true); g.set(2, 5, 2, C.window, true); // eyes
    g.fill(1, 2, 3, 3, 0, 0, C.gold); // wind-up key on the back
  },

  castle(g) {
    const rainbow = [C.red, C.orange, C.yellow, C.green, C.blue];
    const col = (i, j, k) => ((i + k) % 2 ? rainbow[j % 5] : rainbow[(j + 2) % 5]);
    const tower = (i0, k0, h) => {
      for (let i = i0; i <= i0 + 1; i++) for (let k = k0; k <= k0 + 1; k++) for (let j = 0; j < h; j++) g.set(i, j, k, col(i, j, k));
    };
    for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) for (let j = 0; j < 2; j++) g.set(i, j, k, col(i, j, k));
    tower(0, 0, 5);
    tower(3, 3, 4);
    tower(3, 0, 3);
    g.clear(1, 2, 1, 1, 3, 4); // a gate in the wall
  },

  sleigh(g) {
    g.fill(0, 5, 0, 0, 0, 0, C.gold); // runners
    g.fill(0, 5, 0, 0, 3, 3, C.gold);
    g.set(5, 1, 0, C.gold); g.set(5, 1, 3, C.gold);
    g.fill(0, 4, 1, 2, 0, 3, C.red); // body
    g.fill(0, 0, 2, 2, 0, 3, C.darkRed); // seat back
    g.clear(2, 4, 2, 2, 1, 2); // open seat
    g.fill(1, 4, 2, 2, 0, 0, C.gold); // trim
    g.fill(1, 4, 2, 2, 3, 3, C.gold);
  },

  crane(g) {
    g.fill(0, 2, 0, 0, 0, 2, C.steel); // base
    g.fill(1, 1, 1, 6, 1, 1, C.yellow); // mast
    g.fill(0, 2, 6, 6, 0, 2, C.yellow); // jib
    g.set(0, 1, 0, C.yellow); g.set(2, 1, 2, C.yellow);
    g.set(2, 5, 2, C.black); g.set(2, 4, 2, C.black); // hook line
  },

  bellCrate(g) {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 3; k++) {
      g.set(i, j, k, (i + j + k) % 2 ? C.wood : C.darkWood);
    }
    g.set(0, 2, 0, C.gold); g.set(1, 2, 1, C.gold); g.set(2, 2, 2, C.gold); g.set(2, 2, 0, C.gold);
  },

  server(g) {
    g.fill(0, 2, 0, 5, 0, 1, C.rack);
    for (let i = 0; i < 3; i++) for (let j = 1; j <= 4; j++) {
      g.set(i, j, 1, (i + j) % 2 ? C.ledGreen : C.ledBlue, true);
    }
  },

  monitors(g) {
    g.fill(2, 3, 0, 0, 0, 0, C.black); // stand
    g.fill(0, 5, 1, 3, 0, 0, C.black); // frame
    for (let i = 0; i < 6; i++) for (let j = 1; j <= 3; j++) g.set(i, j, 1, Math.floor(i / 2) % 2 ? C.screenB : C.screenA, true);
  },

  printer(g) {
    g.fill(0, 3, 0, 1, 0, 2, C.white);
    g.fill(0, 3, 2, 2, 0, 1, 0xcfd8dc);
    g.fill(1, 2, 1, 1, 2, 2, C.black); // slot
    g.fill(1, 2, 0, 1, 3, 3, C.paper); // the "nice list" spilling out
    g.set(1, 0, 3, 0xd32f2f); // a red name on the list
  },

  freezer(g) {
    g.fill(0, 4, 0, 5, 0, 3, C.white);
    g.fill(1, 3, 2, 4, 3, 3, C.screenB);
    g.fill(4, 4, 1, 3, 3, 3, C.gold);
    g.fill(0, 4, 5, 5, 0, 3, C.bodyB);
    g.set(2, 5, 3, C.ledBlue, true);
  },

  cargo(g) {
    g.fill(0, 4, 0, 0, 0, 3, C.darkWood);
    g.fill(0, 4, 1, 3, 0, 3, C.wood);
    g.fill(1, 1, 1, 3, 0, 3, C.red);
    g.fill(3, 3, 1, 3, 0, 3, C.red);
    g.fill(2, 2, 2, 2, 3, 3, C.white);
  },

  guard(g) {
    g.fill(0, 3, 0, 0, 0, 2, C.black);
    g.fill(0, 3, 1, 2, 0, 2, C.orange);
    g.fill(1, 2, 3, 3, 1, 2, C.steel);
    g.fill(1, 2, 3, 3, 2, 2, C.red, true);
    g.set(2, 4, 1, C.yellow, true);
  },
};

/** @returns {Array<{i:number,j:number,k:number,color:number,glow:boolean}>} */
export function kindBlocks(kind, nx, ny, nz, accent, seed = 1) {
  const g = grid(nx, ny, nz);
  BUILD[kind](g, nx, ny, nz, accent, rng(seed));
  return g.out();
}
