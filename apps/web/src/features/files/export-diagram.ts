import type { SchemaDocument } from "@schemapilot/schema-core";
import { DIAGRAM_COLORS, DIAGRAM_FONT, drawDiagram, type DiagramPalette } from "./diagram-svg";
import { downloadBlob, toFileName } from "./download";

export type DiagramFormat = "svg" | "png" | "pdf";

const FONTS = [
  { file: "IBMPlexMono-Regular.ttf", weight: 400 },
  { file: "IBMPlexMono-Medium.ttf", weight: 500 },
] as const;
const PNG_SCALE = 2;
/** Browsers refuse canvases that are larger than this on a side or in total. */
const MAX_CANVAS_SIDE = 16_000;
const MAX_CANVAS_PIXELS = 120_000_000;
const POINTS_PER_PIXEL = 0.75;
/** The largest page that PDF readers have to support. */
const MAX_PAGE_POINTS = 14_400;

/** Pictures always use the light theme, which suits documents and printing. */
function readLightPalette(): DiagramPalette {
  const probe = window.document.createElement("div");
  probe.dataset.theme = "light";
  probe.hidden = true;
  window.document.body.append(probe);
  const styles = getComputedStyle(probe);
  const colorOf = (name: string) => styles.getPropertyValue(`--${name}`).trim();
  const palette = Object.fromEntries(DIAGRAM_COLORS.map((name) => [name, colorOf(name)])) as DiagramPalette;
  palette.background = colorOf("card");
  probe.remove();
  return palette;
}

async function loadFont(file: string): Promise<string> {
  const response = await fetch(`/fonts/${file}`);
  if (!response.ok) throw new Error(`Loading ${file} failed with status ${response.status}`);
  const url = await new Promise<string>((resolve, reject) => {
    response
      .blob()
      .then((blob) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(reader.error ?? new Error(`Reading ${file} failed`));
        reader.readAsDataURL(blob);
      })
      .catch(reject);
  });
  return url.slice(url.indexOf(",") + 1);
}

function loadFonts() {
  return Promise.all(FONTS.map(async (font) => ({ ...font, data: await loadFont(font.file) })));
}

async function createPng(document: SchemaDocument, title: string): Promise<Blob> {
  const faces = (await loadFonts()).map(
    ({ weight, data }) =>
      `@font-face{font-family:"${DIAGRAM_FONT}";font-weight:${weight};src:url(data:font/ttf;base64,${data})}`,
  );
  const { svg, width, height } = drawDiagram(document, title, readLightPalette(), faces.join(""));
  const scale = Math.min(
    PNG_SCALE,
    MAX_CANVAS_SIDE / Math.max(width, height),
    Math.sqrt(MAX_CANVAS_PIXELS / (width * height)),
  );
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = window.document.createElement("canvas");
    canvas.width = Math.floor(width * scale);
    canvas.height = Math.floor(height * scale);
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("The browser could not create the image");
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function createPdf(document: SchemaDocument, title: string): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }, fonts] = await Promise.all([
    import("jspdf"),
    import("svg2pdf.js"),
    loadFonts(),
  ]);
  const { svg, width, height } = drawDiagram(document, title, readLightPalette());
  const scale = Math.min(POINTS_PER_PIXEL, MAX_PAGE_POINTS / Math.max(width, height));
  const page = { width: width * scale, height: height * scale };
  const pdf = new jsPDF({
    unit: "pt",
    format: [page.width, page.height],
    orientation: page.width > page.height ? "landscape" : "portrait",
    compress: true,
  });
  pdf.setProperties({ title });
  for (const { file, weight, data } of fonts) {
    pdf.addFileToVFS(file, data);
    pdf.addFont(file, DIAGRAM_FONT, "normal", weight);
  }
  const root = new DOMParser().parseFromString(svg, "image/svg+xml").documentElement;
  await svg2pdf(root, pdf, { x: 0, y: 0, ...page });
  return pdf.output("blob");
}

export async function exportDiagram(
  document: SchemaDocument,
  projectName: string,
  format: DiagramFormat,
): Promise<void> {
  const fileName = toFileName(projectName, format);
  switch (format) {
    case "svg": {
      const { svg } = drawDiagram(document, projectName, readLightPalette());
      return downloadBlob(new Blob([svg], { type: "image/svg+xml" }), fileName);
    }
    case "png":
      return downloadBlob(await createPng(document, projectName), fileName);
    case "pdf":
      return downloadBlob(await createPdf(document, projectName), fileName);
  }
}
