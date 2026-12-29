export interface MapImageFooter {
  title: string;
  details: string;
  generated: string;
}

const FOOTER_HEIGHT = 160;

/** 3200 × 2000 px with the footer. Laid out small, then scaled up: a larger layout makes the names too small to read on a slide. */
export const MAP_IMAGE = { width: 1200, height: 690, scale: 8 / 3 };

const PADDING = 48;

/** Returns a PNG data URL. Throws when a photo's server does not allow reading the canvas back. */
export function mapImageWithFooter(map: HTMLCanvasElement, footer: MapImageFooter) {
  const canvas = document.createElement("canvas");
  canvas.width = map.width;
  canvas.height = map.height + FOOTER_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return map.toDataURL("image/png");

  // The canvas cannot read CSS variables.
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const font = (weight: number, size: number) => `${weight} ${size}px "Geist Variable", sans-serif`;

  context.fillStyle = token("--card");
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(map, 0, 0);

  const top = map.height;
  context.fillStyle = token("--border");
  context.fillRect(0, top, canvas.width, 2);

  context.textBaseline = "middle";
  context.textAlign = "left";
  context.fillStyle = token("--foreground");
  context.font = font(600, 34);
  context.fillText(footer.title, PADDING, top + 58, canvas.width / 2);
  context.fillStyle = token("--muted-foreground");
  context.font = font(400, 24);
  context.fillText(footer.details, PADDING, top + 108, canvas.width / 2);

  context.textAlign = "right";
  context.fillStyle = token("--primary");
  context.font = font(600, 30);
  context.fillText("Color Bank Hub", canvas.width - PADDING, top + 58);
  context.fillStyle = token("--muted-foreground");
  context.font = font(400, 24);
  context.fillText(footer.generated, canvas.width - PADDING, top + 108, canvas.width / 2 - PADDING * 2);

  return canvas.toDataURL("image/png");
}
