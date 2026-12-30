import * as T from "three";

export type IndoreTextures = {
  facadeDefault: T.CanvasTexture;
  facadeLevels: T.CanvasTexture;
  facadeRecorded: T.CanvasTexture;
  rooftop: T.CanvasTexture;
  rooftopTerracotta: T.CanvasTexture;
  rooftopIndustrial: T.CanvasTexture;
  asphalt: T.CanvasTexture;
  ground: T.CanvasTexture;
  water: T.CanvasTexture;
  dispose: () => void;
};

function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureRepeat(tex: T.CanvasTexture, rx = 1, ry = 1) {
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = 4;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

// Neutral luminance-friendly window facade (tinted via vertex colors for rich ward character)
function createFacadeTexture(
  kind: "default" | "levels" | "recorded",
): T.CanvasTexture {
  const W = 256;
  const H = 256;
  const c = makeCanvas(W, H);
  const ctx = c.getContext("2d")!;
  const rand = seeded(kind === "recorded" ? 11 : kind === "levels" ? 29 : 47);

  ctx.fillStyle =
    kind === "recorded"
      ? "#e4eaee"
      : kind === "levels"
        ? "#f4eadb"
        : "#f2ede2";
  ctx.fillRect(0, 0, W, H);

  // Subtle plaster grain
  for (let i = 0; i < 1100; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const a = 0.02 + rand() * 0.04;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(85,74,60,${a})`;
    ctx.fillRect(x, y, 2 + rand() * 4, 2 + rand() * 3);
  }

  const rows = kind === "recorded" ? 4 : 2;
  const cols = kind === "recorded" ? 6 : 4;
  const cellW = W / cols;
  const cellH = H / rows;

  for (let r = 0; r < rows; r++) {
    const y0 = r * cellH;
    // Indian sunshade / cornice band (chajja)
    ctx.fillStyle = kind === "recorded" ? "#b8c7cf" : "rgba(130,108,86,0.25)";
    ctx.fillRect(0, y0, W, kind === "recorded" ? 6 : 10);
    ctx.fillStyle = "rgba(255,252,244,0.34)";
    ctx.fillRect(0, y0 + (kind === "recorded" ? 6 : 10), W, 3);

    for (let col = 0; col < cols; col++) {
      const x0 = col * cellW;
      const padX = kind === "recorded" ? cellW * 0.09 : cellW * 0.21;
      const padTop = kind === "recorded" ? cellH * 0.16 : cellH * 0.26;
      const winW = cellW - padX * 2;
      const winH = kind === "recorded" ? cellH * 0.64 : cellH * 0.45;

      // Recess shadow
      ctx.fillStyle = "rgba(55,48,42,0.24)";
      ctx.fillRect(x0 + padX - 2, y0 + padTop - 2, winW + 4, winH + 4);

      const lit = rand() > 0.7;
      ctx.fillStyle =
        kind === "recorded"
          ? lit
            ? "#8eb2be"
            : "#456472"
          : lit
            ? "#8c9698"
            : "#4b5458";
      ctx.fillRect(x0 + padX, y0 + padTop, winW, winH);

      ctx.fillStyle = "rgba(244,248,250,0.22)";
      ctx.fillRect(x0 + padX + 2, y0 + padTop + 2, winW * 0.35, winH - 4);

      ctx.fillStyle = "rgba(232,226,214,0.5)";
      ctx.fillRect(x0 + padX + winW * 0.48, y0 + padTop, 2, winH);

      if (kind !== "recorded") {
        ctx.fillStyle = "rgba(105,92,78,0.34)";
        ctx.fillRect(x0 + padX - 4, y0 + padTop + winH, winW + 8, 4);
      }
    }
  }

  // Ground plinth weathering
  const grad = ctx.createLinearGradient(0, H - 30, 0, H);
  grad.addColorStop(0, "rgba(85,72,56,0)");
  grad.addColorStop(1, "rgba(85,72,56,0.16)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - 30, W, 30);

  return configureRepeat(new T.CanvasTexture(c), 1, 1);
}

function createRooftopTexture(): T.CanvasTexture {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const rand = seeded(91);
  ctx.fillStyle = "#ece6da";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 600; i++) {
    const a = 0.03 + rand() * 0.05;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(110,94,76,${a})`;
    ctx.fillRect(rand() * S, rand() * S, 2 + rand() * 4, 2 + rand() * 3);
  }
  // Subtle roof tile / slab seams
  ctx.strokeStyle = "rgba(120,104,88,0.16)";
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, S - 4, S - 4);
  ctx.beginPath();
  ctx.moveTo(S / 2, 0);
  ctx.lineTo(S / 2, S);
  ctx.moveTo(0, S / 2);
  ctx.lineTo(S, S / 2);
  ctx.stroke();
  return configureRepeat(new T.CanvasTexture(c), 1, 1);
}

function createTerracottaRoofTexture(): T.CanvasTexture {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const rand = seeded(409);
  ctx.fillStyle = "#e8dfd5";
  ctx.fillRect(0, 0, S, S);
  // Subtle clay tile ribs (tinted warmly by vertex color)
  for (let y = 0; y < S; y += 8) {
    ctx.fillStyle = y % 16 === 0 ? "rgba(115,62,40,0.15)" : "rgba(255,244,230,0.15)";
    ctx.fillRect(0, y, S, 4);
  }
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = `rgba(95,52,32,${0.03 + rand() * 0.05})`;
    ctx.fillRect(rand() * S, rand() * S, 4, 2);
  }
  return configureRepeat(new T.CanvasTexture(c), 1, 1);
}

function createIndustrialRoofTexture(): T.CanvasTexture {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#cfd5da";
  ctx.fillRect(0, 0, S, S);
  // Corrugated metal ribs & skylight strips
  for (let x = 0; x < S; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? "rgba(60,72,82,0.18)" : "rgba(255,255,255,0.18)";
    ctx.fillRect(x, 0, 3, S);
  }
  ctx.fillStyle = "rgba(165,204,224,0.34)";
  ctx.fillRect(0, 24, S, 10);
  ctx.fillRect(0, 84, S, 10);
  return configureRepeat(new T.CanvasTexture(c), 1, 1);
}

function createAsphaltTexture(): T.CanvasTexture {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const rand = seeded(133);
  ctx.fillStyle = "#525759";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2200; i++) {
    const v = 64 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 2})`;
    ctx.fillRect(rand() * S, rand() * S, 1.5, 1.5);
  }
  ctx.fillStyle = "rgba(35,38,40,0.1)";
  ctx.fillRect(S * 0.2, 0, S * 0.16, S);
  ctx.fillRect(S * 0.64, 0, S * 0.16, S);
  return configureRepeat(new T.CanvasTexture(c), 1, 1);
}

function createGroundTexture(): T.CanvasTexture {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const rand = seeded(211);
  // Warm sandstone base matching themed city aesthetic
  ctx.fillStyle = "#e8ddc8";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 2400; i++) {
    const t = rand();
    ctx.fillStyle =
      t < 0.35
        ? "rgba(200,186,160,0.18)"
        : t < 0.72
          ? "rgba(248,240,224,0.24)"
          : "rgba(155,175,130,0.14)";
    const sz = 2 + rand() * 8;
    ctx.fillRect(rand() * S, rand() * S, sz, sz);
  }
  return configureRepeat(new T.CanvasTexture(c), 80, 80);
}

function createWaterTexture(): T.CanvasTexture {
  const S = 128;
  const c = makeCanvas(S, S);
  const ctx = c.getContext("2d")!;
  const rand = seeded(307);
  // Vibrant teal water matching city theme aesthetic
  ctx.fillStyle = "#52a4b8";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 140; i++) {
    ctx.fillStyle = rand() > 0.5 ? "rgba(180,220,235,0.2)" : "rgba(45,105,128,0.18)";
    ctx.fillRect(rand() * S, rand() * S, 12 + rand() * 24, 2);
  }
  return configureRepeat(new T.CanvasTexture(c), 24, 6);
}

export function createIndoreTextures(): IndoreTextures {
  const facadeDefault = createFacadeTexture("default");
  const facadeLevels = createFacadeTexture("levels");
  const facadeRecorded = createFacadeTexture("recorded");
  const rooftop = createRooftopTexture();
  const rooftopTerracotta = createTerracottaRoofTexture();
  const rooftopIndustrial = createIndustrialRoofTexture();
  const asphalt = createAsphaltTexture();
  const ground = createGroundTexture();
  const water = createWaterTexture();
  return {
    facadeDefault,
    facadeLevels,
    facadeRecorded,
    rooftop,
    rooftopTerracotta,
    rooftopIndustrial,
    asphalt,
    ground,
    water,
    dispose() {
      facadeDefault.dispose();
      facadeLevels.dispose();
      facadeRecorded.dispose();
      rooftop.dispose();
      rooftopTerracotta.dispose();
      rooftopIndustrial.dispose();
      asphalt.dispose();
      ground.dispose();
      water.dispose();
    },
  };
}
