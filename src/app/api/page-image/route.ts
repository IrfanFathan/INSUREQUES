import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { loadRawQuestions } from "@/lib/questions";

interface CropBox {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  pageWidth: number;
  pageHeight: number;
}

let cachedCrops: Record<string, CropBox> | null = null;

function loadRowCrops(): Record<string, CropBox> {
  if (!cachedCrops) {
    const cropPath = path.resolve(process.cwd(), "data/row_crops.json");
    if (fs.existsSync(cropPath)) {
      cachedCrops = JSON.parse(fs.readFileSync(cropPath, "utf8")) as Record<
        string,
        CropBox
      >;
    } else {
      cachedCrops = {};
    }
  }
  return cachedCrops;
}

export async function GET(request: Request): Promise<NextResponse> {
  const url = new URL(request.url);
  const questionId = url.searchParams.get("questionId")?.trim().toUpperCase();
  const pageParam = url.searchParams.get("page");
  const full = url.searchParams.get("full") === "1";

  let pageNumber: number | null = null;
  let cropBox: CropBox | null = null;

  if (questionId) {
    const raw = loadRawQuestions().find((q) => q.id === questionId);
    if (!raw) {
      return NextResponse.json({ error: "Unknown questionId" }, { status: 404 });
    }
    pageNumber = raw.source_page;
    if (!full) {
      cropBox = loadRowCrops()[questionId] ?? null;
    }
  } else if (pageParam) {
    const parsed = Number.parseInt(pageParam, 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 61) {
      return NextResponse.json({ error: "Invalid page number" }, { status: 400 });
    }
    pageNumber = parsed;
  } else {
    return NextResponse.json(
      { error: "Provide questionId or page parameter" },
      { status: 400 }
    );
  }

  const fileName = `page-${String(pageNumber).padStart(2, "0")}.png`;
  const pagesDir = path.resolve(process.cwd(), "data/pages");
  const filePath = path.resolve(pagesDir, fileName);
  if (!filePath.startsWith(pagesDir + path.sep) || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Page image not found" }, { status: 404 });
  }

  let pipeline = sharp(filePath);
  if (cropBox) {
    pipeline = pipeline.extract({
      left: Math.max(0, cropBox.x),
      top: Math.max(0, cropBox.y),
      width: Math.max(1, cropBox.width),
      height: Math.max(1, cropBox.height),
    });
  }

  const buffer = await pipeline
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}

