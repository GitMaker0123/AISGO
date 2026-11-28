const COLOR_MAP = {
  azul: "#38bdf8", blue: "#38bdf8", verde: "#34d399", green: "#34d399",
  roxo: "#a78bfa", purple: "#a78bfa", laranja: "#fb923c", orange: "#fb923c",
  rosa: "#f472b6", pink: "#f472b6", vermelho: "#f87171", red: "#f87171",
  amarelo: "#facc15", yellow: "#facc15", dourado: "#fbbf24", gold: "#fbbf24",
  ciano: "#22d3ee", cyan: "#22d3ee"
};

export const AISGOPlugin = {
  meta: {
    id: "aisgo-image-engine",
    name: "AISGO",
    fullName: "Sistema de IA Generativa Offline",
    version: "1.3.0",
    autoAttachTo: "Luminous",
    outputFormat: "image/png"
  },

  detectRequestedKind(prompt = "") {
    const p = String(prompt || "").toLowerCase();
    if (/diagrama|fluxo|esquema|diagram|flow|etapa|arquitetura/.test(p)) return "diagram";
    if (/card|cartão|cartao|painel|resumo|ficha|quadro/.test(p)) return "card";
    if (/badge|selo|tag|emblema|medalha/.test(p)) return "badge";
    if (/ícone|icone|icon|grade|grid|módulos|modulos/.test(p)) return "icon_grid";
    return "scene_abstract";
  },

  detectCustomColor(prompt = "") {
    const p = String(prompt || "").toLowerCase();
    for (const [key, hex] of Object.entries(COLOR_MAP)) {
      if (new RegExp(`\\b${key}\\b`, "i").test(p)) return hex;
    }
    return null;
  },

  async loadExamplesFromFile(baseUrl = "./", filePath = "aisgo-examples.json") {
    try {
      const url = new URL(filePath, baseUrl).href;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    }
  },

  analyzeRequest(prompt = "", examples = [], extraContext = {}) {
    const requestedKind = extraContext.requestedKind || this.detectRequestedKind(prompt);
    const customColor = extraContext.customColor || this.detectCustomColor(prompt);
    const words = String(prompt || "")
      .toLowerCase()
      .split(/[^\p{L}\p{N}_-]+/u)
      .filter((w) => w.length > 2);

    let bestExample = null;
    let bestScore = -1;

    for (const ex of examples || []) {
      if (!ex || typeof ex !== "object") continue;
      let score = ex.kind === requestedKind ? 4 : 0;
      const tags = Array.isArray(ex.tags) ? ex.tags.map((t) => String(t).toLowerCase()) : [];
      for (const word of words) {
        if (tags.some((t) => t.includes(word) || word.includes(t))) score += 2;
        if (String(ex.id || "").toLowerCase().includes(word)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestExample = ex;
      }
    }

    const fallbackExample = {
      id: "aisgo-builtin-fallback",
      kind: requestedKind,
      tags: [requestedKind, "luminous", "lumen", "offline"],
      palette: ["#090d16", "#38bdf8", "#818cf8", "#f8fafc"],
      layers: [
        { type: "orb", x: 0.36, y: 0.42, r: 0.18 },
        { type: "orb", x: 0.64, y: 0.52, r: 0.14 }
      ]
    };

    const example = bestExample || fallbackExample;
    const exampleKind = example.kind || "scene_abstract";
    const adaptationMode =
      exampleKind === requestedKind
        ? "direct_match"
        : `adapted_${exampleKind}_to_${requestedKind}`;

    const adaptedLayers = this.adaptLayersToKind(
      Array.isArray(example.layers) ? example.layers : [],
      requestedKind,
      adaptationMode
    );

    return {
      prompt: String(prompt || ""),
      requestedKind,
      exampleId: example.id || "example-item",
      exampleKind,
      adaptationMode,
      customColor,
      palette:
        Array.isArray(example.palette) && example.palette.length >= 2
          ? example.palette
          : ["#090d16", "#38bdf8", "#818cf8", "#f8fafc"],
      layers: adaptedLayers,
      language: extraContext.language || "pt"
    };
  },

  adaptLayersToKind(layers, requestedKind, adaptationMode) {
    const baseLayers =
      Array.isArray(layers) && layers.length > 0
        ? layers.map((l) => ({ ...l }))
        : [{ type: "orb", x: 0.5, y: 0.45, r: 0.18 }];

    if (requestedKind === "diagram") {
      const count = Math.min(Math.max(baseLayers.length, 3), 4);
      return Array.from({ length: count }, (_, idx) => ({
        type: "bar",
        x: 0.1 + idx * 0.21,
        y: 0.24 + (idx % 3) * 0.15,
        w: 0.18,
        h: 0.12
      }));
    }

    if (requestedKind === "card") {
      return [
        { type: "bar", x: 0.1, y: 0.16, w: 0.8, h: 0.62 },
        { type: "bar", x: 0.16, y: 0.24, w: 0.44, h: 0.06 },
        { type: "bar", x: 0.16, y: 0.36, w: 0.56, h: 0.04 },
        { type: "orb", x: 0.74, y: 0.58, r: 0.11 }
      ];
    }

    if (requestedKind === "badge") {
      return [
        { type: "orb", x: 0.5, y: 0.46, r: 0.25 },
        { type: "bar", x: 0.24, y: 0.42, w: 0.52, h: 0.08 }
      ];
    }

    if (requestedKind === "icon_grid") {
      const cells = [];
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const idx = row * 3 + col;
          cells.push({
            type: idx % 2 === 0 ? "orb" : "bar",
            x: 0.18 + col * 0.27,
            y: 0.28 + row * 0.26,
            r: 0.08,
            w: 0.14,
            h: 0.14
          });
        }
      }
      return cells;
    }

    if (adaptationMode !== "direct_match") {
      return baseLayers.map((l, i) => ({
        type: "orb",
        x: typeof l.x === "number" ? l.x : 0.3 + (i % 3) * 0.18,
        y: typeof l.y === "number" ? l.y : 0.44,
        r: Math.min(typeof l.r === "number" ? l.r : 0.15, 0.24)
      }));
    }

    return baseLayers;
  },

  renderToPngDataUrl(plan, canvasEl = null, options = {}) {
    const maxDim = options.maxCanvasSize || 768;
    const width = Math.min(Math.max(Number(options.width) || 512, 256), maxDim);
    const height = Math.min(Math.max(Number(options.height) || 512, 256), maxDim);

    let canvas = canvasEl;
    if (!canvas) {
      if (typeof document !== "undefined") {
        canvas = document.createElement("canvas");
      } else if (typeof OffscreenCanvas !== "undefined") {
        canvas = new OffscreenCanvas(width, height);
      } else {
        throw new Error("Ambiente sem suporte a Canvas para gerar imagem PNG.");
      }
    }

    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) {
      throw new Error("Não foi possível obter o contexto 2D do Canvas.");
    }

    const palette = plan.palette || ["#090d16", "#38bdf8", "#818cf8", "#f8fafc"];
    const bg = palette[0] || "#090d16";
    const accent = plan.customColor || palette[1] || "#38bdf8";
    const secondary = palette[2] || "#818cf8";
    const textColor = palette[3] || "#f8fafc";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.10)";
    ctx.lineWidth = 1;
    const step = 64;
    for (let gx = step; gx < width; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = step; gy < height; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }
    ctx.restore();

    const alpha = plan.adaptationMode === "direct_match" ? 0.9 : 0.76;
    const layers = Array.isArray(plan.layers) ? plan.layers : [];

    layers.forEach((layer, idx) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      const color = idx % 2 === 0 ? accent : secondary;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;

      if (layer.type === "orb") {
        const radius = (layer.r || 0.14) * Math.min(width, height);
        const cx = (layer.x || 0.5) * width;
        const cy = (layer.y || 0.5) * height;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (layer.type === "bar") {
        const bx = (layer.x || 0.15) * width;
        const by = (layer.y || 0.3) * height;
        const bw = (layer.w || 0.3) * width;
        const bh = (layer.h || 0.1) * height;
        ctx.fillRect(bx, by, bw, bh);
      }
      ctx.restore();
    });

    if (plan.requestedKind === "diagram" && layers.length > 1) {
      ctx.save();
      ctx.strokeStyle = textColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2;
      for (let i = 0; i < layers.length - 1; i++) {
        const a = layers[i];
        const b = layers[i + 1];
        const x1 = ((a.x || 0.1) + (a.w || 0.18)) * width;
        const y1 = ((a.y || 0.25) + (a.h || 0.12) / 2) * height;
        const x2 = (b.x || 0.35) * width;
        const y2 = ((b.y || 0.4) + (b.h || 0.12) / 2) * height;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = "rgba(9, 13, 22, 0.82)";
    ctx.fillRect(0, height - 42, width, 42);
    ctx.fillStyle = textColor;
    ctx.font = "600 14px system-ui, -apple-system, sans-serif";
    const summary = `AISGO • ${plan.requestedKind} • ${plan.prompt}`.slice(0, 62);
    ctx.fillText(summary, 16, height - 16);
    ctx.restore();

    if (typeof canvas.toDataURL === "function") {
      return canvas.toDataURL("image/png");
    }
    throw new Error("Canvas não suporta exportação PNG direta.");
  },

  async generatePng({ prompt, examples = [], context = {}, canvasEl = null, options = {} }) {
    let activeExamples = Array.isArray(examples) && examples.length > 0 ? examples : [];
    if (activeExamples.length === 0) {
      const loaded = await this.loadExamplesFromFile(options.baseUrl || "./", "aisgo-examples.json");
      if (loaded.length > 0) activeExamples = loaded;
    }

    const plan = this.analyzeRequest(prompt, activeExamples, context);
    const pngDataUrl = this.renderToPngDataUrl(plan, canvasEl, options);
    return {
      format: "image/png",
      pngDataUrl,
      plan,
      engine: this.meta.name
    };
  }
};
