import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

/**
 * Current Google Gemini API Nano Banana image generation model from ai.google.dev docs.
 * Override with GEMINI_IMAGE_MODEL if testing a newer/alternate Nano Banana model
 * (e.g., gemini-nano-banana-3, gemini-3.1-flash-image, gemini-3.1-flash-lite-image).
 */
const DEFAULT_MODEL = "gemini-nano-banana-2.1";

const ROOT_DIR = process.cwd();
const BRAND_DIR = path.resolve(ROOT_DIR, "public", "brand");
const ENV_LOCAL_PATH = path.resolve(ROOT_DIR, ".env.local");

interface AssetSpec {
  name: string;
  aspectRatio: "16:9" | "4:3" | "1:1";
  desktopMaxWidth: number;
  mobileWidth: number;
  prompt: string;
}

const SHARED_STYLE_CONSTRAINTS = [
  "Strictly NO text, NO letters, NO numbers, NO words, NO logos, NO watermarks, NO Malayalam script, and NO typography anywhere in the image.",
  "NO people, NO faces, NO hands, NO real brands, and NO real insurance companies.",
  "Color palette strictly limited to deep teal (#0f766e), soft mint-teal (#ccfbf1), slate (#0f172a and #475569), warm gold (#d97706 and #fbbf24), and crisp white (#ffffff / #f8fafc).",
].join(" ");

const ASSET_SPECS: readonly AssetSpec[] = [
  {
    name: "login-hero",
    aspectRatio: "16:9",
    desktopMaxWidth: 1600,
    mobileWidth: 400,
    prompt: `Abstract, calm, modern flat-to-soft-3D editorial illustration of a stylized protective shield, an open minimalist book, and a smooth rising line graph curve floating harmoniously over soft teal-to-warm-gold atmospheric gradients on a clean light slate-white backdrop. ${SHARED_STYLE_CONSTRAINTS}`,
  },
  {
    name: "login-pattern",
    aspectRatio: "1:1",
    desktopMaxWidth: 1600,
    mobileWidth: 400,
    prompt: `Seamless tileable low-contrast geometric background pattern on a soft off-white (#f8fafc) surface with subtle delicate teal and pale warm-gold rounded diamonds, arcs, and fine grid dots. Very quiet, airy, low contrast suitable behind UI cards. ${SHARED_STYLE_CONSTRAINTS}`,
  },
  {
    name: "welcome-empty",
    aspectRatio: "4:3",
    desktopMaxWidth: 1200,
    mobileWidth: 400,
    prompt: `Friendly, simple modern flat-to-soft-3D empty-state illustration showing a clean blank checklist folder, a gentle compass needle, and soft floating geometric leaves in teal, warm gold, and slate on a crisp white background. Minimal, uncluttered composition with generous whitespace. ${SHARED_STYLE_CONSTRAINTS}`,
  },
  {
    name: "success-badge",
    aspectRatio: "1:1",
    desktopMaxWidth: 800,
    mobileWidth: 400,
    prompt: `Small celebratory modern flat-to-soft-3D circular medallion emblem in deep teal and warm gold with an abstract upward ribbon and subtle geometric sparkles on a pure white background. Clean centered iconographic silhouette. ${SHARED_STYLE_CONSTRAINTS}`,
  },
];

function loadEnvLocalKey(keyName: string): string {
  const fromEnv = process.env[keyName]?.trim();
  if (fromEnv) return fromEnv;

  if (!fs.existsSync(ENV_LOCAL_PATH)) return "";
  const raw = fs.readFileSync(ENV_LOCAL_PATH, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    if (key !== keyName) continue;
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1).trim();
    }
    return value;
  }
  return "";
}

function resolveBrandOutputPath(filename: string): string {
  const resolved = path.resolve(BRAND_DIR, filename);
  const rel = path.relative(BRAND_DIR, resolved);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
    throw new Error(`Refusing to write outside public/brand/: ${filename}`);
  }
  return resolved;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${bytes} bytes (${(bytes / 1024).toFixed(1)} KiB)`;
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType?: string; data?: string };
  inline_data?: { mime_type?: string; data?: string };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiPart[];
    };
  }>;
  error?: { message?: string; code?: number; status?: string };
}

async function generateImageWithGemini(
  apiKey: string,
  model: string,
  spec: AssetSpec
): Promise<{ imageBuffer: Buffer; replyText: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [{ text: spec.prompt }],
        },
      ],
      generationConfig: {
        responseModalities: ["TEXT", "IMAGE"],
        imageConfig: {
          aspectRatio: spec.aspectRatio,
        },
      },
    }),
  });

  const payload = (await response.json()) as GeminiResponse;
  if (!response.ok) {
    const detail = payload.error?.message ?? `HTTP ${response.status}`;
    throw new Error(`Gemini API request failed for ${spec.name}: ${detail}`);
  }

  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  const textParts: string[] = [];
  let base64Image = "";

  for (const part of parts) {
    if (typeof part.text === "string" && part.text.trim()) {
      textParts.push(part.text.trim());
    }
    const inline = part.inlineData ?? part.inline_data;
    if (inline?.data && !base64Image) {
      base64Image = inline.data;
    }
  }

  if (!base64Image) {
    throw new Error(
      `Gemini API returned no image data for ${spec.name} (text reply: ${
        textParts.join(" ") || "none"
      })`
    );
  }

  return {
    imageBuffer: Buffer.from(base64Image, "base64"),
    replyText: textParts.join("\n\n") || "(no text reply returned)",
  };
}

async function writeWebpVariants(
  spec: AssetSpec,
  sourceBuffer: Buffer
): Promise<Array<{ relPath: string; sizeBytes: number }>> {
  const desktopFile = `${spec.name}.webp`;
  const mobileFile = `${spec.name}-400.webp`;

  const desktopPath = resolveBrandOutputPath(desktopFile);
  const mobilePath = resolveBrandOutputPath(mobileFile);

  const desktopBuf = await sharp(sourceBuffer)
    .resize({
      width: spec.desktopMaxWidth,
      withoutEnlargement: true,
      fit: "inside",
    })
    .webp({ quality: 86 })
    .toBuffer();

  const mobileBuf = await sharp(sourceBuffer)
    .resize({
      width: spec.mobileWidth,
      withoutEnlargement: true,
      fit: "inside",
    })
    .webp({ quality: 84 })
    .toBuffer();

  fs.writeFileSync(desktopPath, desktopBuf);
  fs.writeFileSync(mobilePath, mobileBuf);

  const written = [
    {
      relPath: path.relative(ROOT_DIR, desktopPath),
      sizeBytes: desktopBuf.byteLength,
    },
    {
      relPath: path.relative(ROOT_DIR, mobilePath),
      sizeBytes: mobileBuf.byteLength,
    },
  ];

  for (const item of written) {
    console.log(`Wrote ${item.relPath} — ${formatBytes(item.sizeBytes)}`);
  }

  return written;
}

async function main() {
  const apiKey = loadEnvLocalKey("GEMINI_API_KEY");
  if (!apiKey || apiKey === "your-gemini-api-key") {
    console.log(
      "GEMINI_API_KEY is missing. Add GEMINI_API_KEY to .env.local (ignored by .gitignore) and re-run to generate assets in public/brand/. Exiting cleanly without failing the build."
    );
    process.exit(0);
  }

  const filterNames = new Set(
    process.argv
      .slice(2)
      .filter((arg) => !arg.startsWith("--"))
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const specsToRun =
    filterNames.size > 0
      ? ASSET_SPECS.filter((s) => filterNames.has(s.name))
      : ASSET_SPECS;

  if (specsToRun.length === 0) {
    console.error(
      `No matching asset names. Available: ${ASSET_SPECS.map((s) => s.name).join(", ")}`
    );
    process.exit(1);
  }

  fs.mkdirSync(BRAND_DIR, { recursive: true });
  const model = process.env.GEMINI_IMAGE_MODEL?.trim() || DEFAULT_MODEL;
  const runDate = new Date().toISOString();
  const logSections: string[] = [
    `# Brand Asset Generation Log`,
    ``,
    `- **Date:** ${runDate}`,
    `- **Model:** \`${model}\``,
    ``,
  ];

  for (const spec of specsToRun) {
    console.log(`Generating ${spec.name} using ${model}...`);
    const { imageBuffer, replyText } = await generateImageWithGemini(
      apiKey,
      model,
      spec
    );
    const written = await writeWebpVariants(spec, imageBuffer);

    logSections.push(`## ${spec.name}`);
    logSections.push(`- **Prompt:** ${spec.prompt}`);
    logSections.push(`- **Model reply:** ${replyText}`);
    logSections.push(`- **Files:**`);
    for (const file of written) {
      logSections.push(`  - \`${file.relPath}\` (${formatBytes(file.sizeBytes)})`);
    }
    logSections.push(``);
  }

  const logPath = resolveBrandOutputPath("GENERATION_LOG.md");
  const logContent = logSections.join("\n");
  fs.writeFileSync(logPath, logContent, "utf8");
  const logSize = fs.statSync(logPath).size;
  console.log(
    `Wrote ${path.relative(ROOT_DIR, logPath)} — ${formatBytes(logSize)}`
  );
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`Asset generation failed: ${message}`);
  process.exit(1);
});

