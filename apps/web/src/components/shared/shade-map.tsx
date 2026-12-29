import { colorMetrics } from "@color-bank-hub/contracts/color";
import { type ClassificationConfig, classifyColor } from "@color-bank-hub/contracts/color-classification";
import type { Shade } from "@color-bank-hub/contracts/shade";
import { PieChart, ScatterChart } from "echarts/charts";
import { AriaComponent, GridComponent, MarkAreaComponent, MarkLineComponent, PolarComponent, TooltipComponent } from "echarts/components";
import { type EChartsCoreOption, type EChartsType, init, setPlatformAPI, use as register } from "echarts/core";
import { LabelLayout } from "echarts/features";
import { CanvasRenderer } from "echarts/renderers";
import { type Ref, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { type AxisKey, axes, bordersOf, captionsOf, type Domain, domainOf, modelAxes, offsetOf, type Region, regionsOf } from "./map-axes";

// Only the parts of ECharts this map draws with, to keep the bundle small.
register([
  ScatterChart,
  PieChart,
  GridComponent,
  PolarComponent,
  MarkAreaComponent,
  MarkLineComponent,
  TooltipComponent,
  AriaComponent,
  LabelLayout,
  CanvasRenderer,
]);

/** 4:3, the shape of every shade photo in the app. */
const PHOTO = [80, 60];
const PHOTO_PIXELS = { width: PHOTO[0] * 6, height: PHOTO[1] * 6 };

/** Keeps the middle of the photo: ECharts would squeeze a photo of another shape into the frame. */
function cropPhoto(photo: HTMLImageElement, frame: HTMLCanvasElement) {
  frame.width = PHOTO_PIXELS.width;
  frame.height = PHOTO_PIXELS.height;
  const scale = Math.max(frame.width / photo.naturalWidth, frame.height / photo.naturalHeight);
  const width = photo.naturalWidth * scale;
  const height = photo.naturalHeight * scale;
  const context = frame.getContext("2d");
  if (!context) return;
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, (frame.width - width) / 2, (frame.height - height) / 2, width, height);
}

/**
 * The browser refuses to download a map with photos it may not read, so permission is asked first (crossOrigin).
 * Without it the photo still shows on screen, only the download fails. ECharts reads the frame from `this`.
 */
function loadPhoto(src: string, onLoad: () => void, onError: () => void) {
  const frame = document.createElement("canvas");
  frame.width = 0;
  const photo = new Image();
  photo.crossOrigin = "anonymous";
  photo.onload = () => {
    cropPhoto(photo, frame);
    onLoad.call(frame);
  };
  photo.onerror = () => {
    photo.onerror = () => onError.call(frame);
    photo.removeAttribute("crossorigin");
    photo.src = src;
  };
  photo.src = src;
  return frame;
}
// ECharts types this as an image, but it draws a canvas the same way.
setPlatformAPI({ loadImage: (...args) => loadPhoto(...args) as unknown as HTMLImageElement });

export type MapView = "season" | "color_family" | "hue_circle" | "custom";

export interface ShadeMapHandle {
  /**
   * The map drawn again at this size (CSS px, times the scale) whatever the screen, without the selection ring.
   * When zoomed, only the part on screen. Null before the chart exists.
   */
  canvas: (width: number, height: number, scale: number) => Promise<HTMLCanvasElement | null>;
}

interface Props {
  ref?: Ref<ShadeMapHandle>;
  /** 1 = the map fits its box. Larger = a bigger canvas to scroll: dots keep their size, so shades that overlap move apart. */
  zoom?: number;
  /** The mouse wheel asks for the zoom to be multiplied by this. Without it the wheel scrolls the page as usual. Must be stable. */
  onWheelZoom?: (factor: number) => void;
  shades: Shade[];
  view: MapView;
  /** Custom view only. */
  axisX: AxisKey;
  axisY: AxisKey;
  /** Active cut-offs of the category; without it the map has no background. */
  config?: ClassificationConfig;
  showPhoto: boolean;
  showScale: boolean;
  hideProductName: boolean;
  activeId: string | null;
  onOpen: (id: string) => void;
  /** Small dots without names, for a preview. */
  compact?: boolean;
  /** A color that is not a shade yet (a prototype request). */
  target?: { hex: string };
}

const TARGET_ID = "target";

const SEASON_TINTS: Record<string, string> = {
  spring: "--spring",
  summer: "--summer",
  autumn: "--autumn",
  winter: "--winter",
  neutral: "--neutral",
};

const SIDES = [
  ["LIGHT", "top-1.5 left-1/2 -translate-x-1/2"],
  ["DEEP", "bottom-1.5 left-1/2 -translate-x-1/2"],
  ["COOL", "left-1.5 top-1/2 -translate-y-1/2 -rotate-90"],
  ["WARM", "right-1.5 top-1/2 -translate-y-1/2 rotate-90"],
];
const CIRCLE_RADIUS = "72%";
const CIRCLE_DOT = 24;
const NAME_SIDES = ["bottom", "top", "right", "left"] as const;

const circleRadius = (size: { width: number; height: number }) => (Math.min(size.width, size.height) / 2) * (Number.parseFloat(CIRCLE_RADIUS) / 100);

/** The first side of each dot where its name covers no other dot. A dot without a free side gets no name until zooming in. */
function sidesForNames(
  dots: { shade: Shade; values: { lchH: number; lchC: number } }[],
  pixelsPerChroma: number,
  dot: { width: number; height: number },
  activeId: string | null,
) {
  const spots = dots.map(({ shade, values }) => {
    const angle = (values.lchH * Math.PI) / 180;
    const distance = values.lchC * pixelsPerChroma;
    return { shade, x: Math.sin(angle) * distance, y: -Math.cos(angle) * distance };
  });
  const sides = new Map<string, (typeof NAME_SIDES)[number]>();
  for (const { shade, x, y } of spots) {
    // About 6px per letter at 10px, in a line of 14px, 5px away from the dot.
    const halfWidth = shade.name.length * 3;
    const centers = {
      bottom: [x, y + dot.height / 2 + 12],
      top: [x, y - dot.height / 2 - 12],
      right: [x + dot.width / 2 + 5 + halfWidth, y],
      left: [x - dot.width / 2 - 5 - halfWidth, y],
    };
    const isFree = (side: (typeof NAME_SIDES)[number]) => {
      const [nameX, nameY] = centers[side];
      return spots.every(
        (other) =>
          other.shade.id === shade.id || Math.abs(other.x - nameX) > halfWidth + dot.width / 2 || Math.abs(other.y - nameY) > 7 + dot.height / 2,
      );
    };
    const side = NAME_SIDES.find(isFree) ?? (shade.id === activeId ? "bottom" : undefined);
    if (side) sides.set(shade.id, side);
  }
  return sides;
}

/** The option of a `full` size map, moved so that a smaller canvas shows the part that starts at x, y. */
function windowOf(option: EChartsCoreOption, full: { width: number; height: number }, x: number, y: number): EChartsCoreOption {
  if (option.polar) {
    const center = [full.width / 2 - x, full.height / 2 - y];
    const radius = circleRadius(full);
    const series = option.series as { type: string }[];
    return {
      ...option,
      polar: { center, radius },
      series: series.map((entry) => (entry.type === "pie" ? { ...entry, center, radius: [0, radius], avoidLabelOverlap: false } : entry)),
    };
  }
  const { left, right, top, bottom } = option.grid as { left: number; right: number; top: number; bottom: number };
  return {
    ...option,
    // outerBoundsMode: by default ECharts shrinks a grid that is larger than the canvas until it fits.
    grid: { left: left - x, top: top - y, width: full.width - left - right, height: full.height - top - bottom, outerBoundsMode: "none" },
  };
}

/** On screen the sides are page text over the chart (SIDES), so a downloaded map needs them drawn. */
function drawSides(image: HTMLCanvasElement, size: { width: number; height: number; scale: number }, color: string, fontFamily: string) {
  const context = image.getContext("2d");
  if (!context) return;
  const { width, height, scale } = size;
  const write = (text: string, x: number, y: number, angle: number) => {
    context.setTransform(scale, 0, 0, scale, x * scale, y * scale);
    context.rotate(angle);
    context.fillText(text, 0, 0);
  };
  context.save();
  context.fillStyle = color;
  context.font = `500 10px ${fontFamily}`;
  context.textAlign = "center";
  context.textBaseline = "middle";
  write("LIGHT", width / 2, 14, 0);
  write("DEEP", width / 2, height - 14, 0);
  write("COOL", 14, height / 2, -Math.PI / 2);
  write("WARM", width - 14, height / 2, Math.PI / 2);
  context.restore();
}

function photosLoaded(urls: string[]) {
  return Promise.all(urls.map((url) => new Promise<void>((resolve) => loadPhoto(url, resolve, resolve))));
}

function noPhotoImage(style: CSSStyleDeclaration) {
  const token = (name: string) => style.getPropertyValue(name).trim();
  const [width, height] = PHOTO;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 3}" height="${height * 3}" viewBox="0 0 ${width} ${height}">
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="4" fill="${token("--muted")}" stroke="${token("--border")}"/>
    <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="10" fill="${token("--muted-foreground")}">No photo</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Built as DOM nodes so shade names are never parsed as HTML. */
function tooltipOf(shade: Shade, numbers: string) {
  const card = document.createElement("div");
  card.style.cssText = "display:flex;gap:8px;align-items:center;font-size:11px";
  const picture = document.createElement(shade.lipPhotoUrl ? "img" : "span");
  picture.style.cssText = `width:48px;height:36px;border-radius:4px;object-fit:cover;flex:none;background:${shade.hex}`;
  if (picture instanceof HTMLImageElement && shade.lipPhotoUrl) picture.src = shade.lipPhotoUrl;
  const text = document.createElement("div");
  const capital = (value: string) => value[0].toUpperCase() + value.slice(1);
  const profile = [
    shade.undertone && capital(shade.undertone),
    shade.season && capital(shade.season),
    shade.hueMunsell && `Hue ${shade.hueMunsell}`,
    shade.valueClass && `${shade.valueClass} Value`,
    shade.chromaClass && `${shade.chromaClass} Chroma`,
  ];
  const row = (...content: (string | Node)[]) => {
    const line = document.createElement("div");
    line.append(...content);
    text.append(line);
  };
  const brand = document.createElement("b");
  brand.textContent = shade.brand.name;
  if (shade.id === TARGET_ID) {
    brand.textContent = "Target";
    row(brand, ` • ${shade.hex}`);
  } else {
    row(shade.formatItem.name);
    row(brand, ` • ${shade.product.name} • ${shade.name}`);
  }
  if (profile.some(Boolean)) row(profile.filter(Boolean).join(" | "));
  if (numbers) row(numbers);
  card.append(picture, text);
  return card;
}

export function ShadeMap({
  ref,
  zoom = 1,
  onWheelZoom,
  shades,
  view,
  axisX,
  axisY,
  config,
  showPhoto,
  showScale,
  hideProductName,
  activeId,
  onOpen,
  compact,
  target,
}: Props) {
  const box = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const anchor = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const instance = init(element);
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(element);
    return () => {
      observer.disconnect();
      instance.dispose();
    };
  }, []);

  useEffect(() => {
    const area = scroller.current;
    if (!area || !onWheelZoom) return;
    // React's onWheel is passive and cannot stop the page from scrolling too.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = area.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      anchor.current = { x, y, left: (area.scrollLeft + x) / area.scrollWidth, top: (area.scrollTop + y) / area.scrollHeight };
      // About 10% per mouse notch; a trackpad's many small events add up the same.
      onWheelZoom(Math.exp(-event.deltaY * 0.001));
    };
    // Not ECharts' own zoom: it drops a region line as soon as one of its ends leaves the view.
    let last: { x: number; y: number } | null = null;
    const onDown = (event: PointerEvent) => {
      if (event.button === 0) last = { x: event.clientX, y: event.clientY };
    };
    const onMove = (event: PointerEvent) => {
      if (!last) return;
      area.scrollLeft -= event.clientX - last.x;
      area.scrollTop -= event.clientY - last.y;
      last = { x: event.clientX, y: event.clientY };
    };
    const onUp = () => {
      last = null;
    };
    area.addEventListener("wheel", onWheel, { passive: false });
    area.addEventListener("pointerdown", onDown);
    area.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      area.removeEventListener("wheel", onWheel);
      area.removeEventListener("pointerdown", onDown);
      area.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [onWheelZoom]);

  // Keeps the point under the mouse in place after a zoom.
  useLayoutEffect(() => {
    const area = scroller.current;
    const point = anchor.current;
    if (!area || !point) return;
    area.scrollLeft = point.left * area.scrollWidth - point.x;
    area.scrollTop = point.top * area.scrollHeight - point.y;
    anchor.current = null;
  }, [zoom]);

  useImperativeHandle(ref, () => ({
    canvas: async (width, height, scale) => {
      const element = box.current;
      const area = scroller.current;
      if (!element || !area) return null;
      // The whole zoomed map would pass the browser's canvas limit, so only the part on screen is drawn.
      const full = { width: width * zoom, height: height * zoom };
      const x = (area.scrollLeft / area.scrollWidth) * full.width;
      const y = (area.scrollTop / area.scrollHeight) * full.height;
      const instance = init(document.createElement("div"), null, { width, height });
      try {
        instance.setOption(windowOf(buildOption(element, full, false), full, x, y));
        if (showPhoto) await photosLoaded(shades.map((shade) => shade.lipPhotoUrl ?? noPhotoImage(getComputedStyle(element))));
        const style = getComputedStyle(element);
        const image = instance.getRenderedCanvas({ pixelRatio: scale, backgroundColor: style.getPropertyValue("--card").trim() });
        if (view === "season") drawSides(image, { width, height, scale }, style.getPropertyValue("--muted-foreground").trim(), style.fontFamily);
        return image;
      } finally {
        instance.dispose();
      }
    },
  }));

  function buildOption(element: HTMLElement, size: { width: number; height: number }, showSelection: boolean) {
    // The canvas cannot read CSS variables, so theme tokens are resolved here.
    const style = getComputedStyle(element);
    const token = (name: string) => style.getPropertyValue(name).trim();
    const muted = token("--muted-foreground");
    const foreground = token("--foreground");
    const border = token("--border");
    const noPhoto = noPhotoImage(style);
    const targetShade =
      target && ({ id: TARGET_ID, hex: target.hex, name: "Target", brand: { name: "Prototype" }, product: { name: "Target" } } as Shade);
    const metrics = (targetShade ? [...shades, targetShade] : shades).map((shade) => ({ shade, values: colorMetrics(shade.hex) }));

    // Chroma 100 is the outer ring; a more vivid shade widens it.
    const outerChroma = Math.max(100, ...metrics.map(({ values }) => Math.ceil(values.lchC / 10) * 10));
    const circleDot = showPhoto ? { width: PHOTO[0], height: PHOTO[1] } : { width: CIRCLE_DOT, height: CIRCLE_DOT };
    const nameSides =
      view === "hue_circle"
        ? sidesForNames(metrics, circleRadius(size) / outerChroma, circleDot, activeId)
        : new Map<string, (typeof NAME_SIDES)[number]>();

    /** `at` is the position of a shade in the view's coordinates. */
    const dots = (keys: AxisKey[], at: (values: (typeof metrics)[number]["values"], shade: Shade) => number[]) =>
      metrics.map(({ shade, values }) => {
        const isTarget = shade.id === TARGET_ID;
        const photo = showPhoto && !isTarget ? (shade.lipPhotoUrl ?? noPhoto) : null;
        const height = (photo ? PHOTO[1] : compact ? 14 : view === "hue_circle" ? CIRCLE_DOT : 30) * (isTarget ? 1.6 : 1);
        const line = { fontSize: 10, lineHeight: 14, color: foreground };
        return {
          id: shade.id,
          shade,
          numbers: keys.map((key) => `${axes[key].label}: ${Math.round(values[key])}${axes[key].hue ? "°" : ""}`).join(" • "),
          value: at(values, shade),
          symbol: photo ? `image://${photo}` : "circle",
          symbolSize: photo ? PHOTO : height,
          // Mockup: brand and product above the dot, shade name below. The gap line is as tall as the dot.
          label: isTarget
            ? { show: true, position: "bottom", formatter: (): string => "Target", ...line, fontWeight: 600 }
            : compact
              ? { show: false }
              : view === "hue_circle"
                ? // Only where it covers no other dot: it would be read as that dot's name.
                  {
                    show: nameSides.has(shade.id),
                    position: nameSides.get(shade.id),
                    formatter: (): string => shade.name,
                    ...line,
                    fontWeight: shade.id === activeId ? 600 : 400,
                  }
                : {
                    formatter: (): string =>
                      `{top|${hideProductName ? " " : `${shade.brand.name.toUpperCase()} • ${shade.product.name}`}}\n{gap| }\n{name|${shade.name}}`,
                    rich: { top: { ...line, fontWeight: 600 }, gap: { lineHeight: height + 6 }, name: line },
                  },
          itemStyle: {
            color: shade.hex,
            // Overlapping shades stay where their numbers put them; the opacity keeps both visible.
            opacity: isTarget ? 1 : 0.9,
            // Not the brand color: it is too close to lip shades to stand out.
            borderColor: (showSelection && shade.id === activeId) || isTarget ? foreground : token("--card"),
            borderWidth: (showSelection && shade.id === activeId) || isTarget ? 3 : 1,
          },
        };
      });
    const label = { show: true, position: "inside" };
    // Two names on top of each other cannot be read; hover still shows the hidden one.
    const labelLayout = { hideOverlap: true };
    const common = {
      animation: false,
      aria: { enabled: true },
      textStyle: { fontFamily: style.fontFamily },
      tooltip: {
        trigger: "item",
        confine: true,
        backgroundColor: token("--popover"),
        borderColor: border,
        textStyle: { color: token("--popover-foreground") },
        formatter: ({ data }: { data: { shade?: Shade; numbers?: string } }) => (data.shade ? tooltipOf(data.shade, data.numbers ?? "") : ""),
      },
    };
    let option: EChartsCoreOption;

    if (view === "hue_circle") {
      const areas = (config?.hueMunsell.rules ?? [])
        .flatMap((rule) => (rule.hue ? [{ name: rule.label, ...rule.hue }] : []))
        .sort((a, b) => a.min - b.min);
      const slices: { name: string; value: number }[] = [];
      let cursor = areas[0]?.min ?? 0;
      for (const area of areas) {
        // An empty slice keeps the next area at its own angle when the rules leave a gap.
        if (area.min > cursor) slices.push({ name: "", value: area.min - cursor });
        const sweep = (area.max - area.min + 360) % 360 || 360;
        slices.push({ name: area.name, value: sweep });
        cursor = area.min + sweep;
      }
      option = {
        ...common,
        polar: { radius: CIRCLE_RADIUS },
        angleAxis: {
          type: "value",
          min: 0,
          max: 360,
          startAngle: 90,
          clockwise: true,
          interval: 30,
          axisLine: { lineStyle: { color: muted } },
          axisLabel: { color: muted, fontSize: 9, formatter: "{value}°" },
          splitLine: { show: false },
        },
        radiusAxis: {
          min: 0,
          max: outerChroma,
          axisLine: { show: false },
          axisLabel: { color: muted, fontSize: 9 },
          splitLine: { lineStyle: { color: border, type: "dashed" } },
        },
        series: [
          {
            type: "pie",
            silent: true,
            z: 0,
            radius: [0, CIRCLE_RADIUS],
            startAngle: 90 - (areas[0]?.min ?? 0),
            data: slices,
            itemStyle: { color: "transparent", borderColor: border, borderWidth: 1 },
            label: { position: "outside", distance: 22, fontSize: 11, fontWeight: 600, color: token("--foreground") },
            labelLine: { show: false },
          },
          // ECharts polar data is [radius, angle].
          {
            type: "scatter",
            coordinateSystem: "polar",
            data: dots(["lchH", "lchC"], (values) => [values.lchC, values.lchH]),
            label,
            labelLayout,
          },
        ],
      };
    } else {
      const family = view === "color_family";
      const [keyX, keyY]: AxisKey[] =
        view === "custom"
          ? [axisX, axisY]
          : family
            ? [modelAxes[config?.colorFamily.model ?? "hsl"].hue, modelAxes[config?.valueClass.model ?? "hsl"].lightness]
            : [modelAxes[config?.season.model ?? "hsl"].hue, modelAxes[config?.season.model ?? "hsl"].lightness];
      const domainX = domainOf(
        keyX,
        metrics.map(({ values }) => values[keyX]),
      );
      const domainY = domainOf(
        keyY,
        metrics.map(({ values }) => values[keyY]),
      );
      // One column per family in rule order, or one per sub when the family has sub rules.
      const families = family ? [...new Set(config?.colorFamily.rules.map((rule) => rule.label))] : [];
      const columns = families.flatMap((name): { family: string; sub: string | null }[] => {
        const subs = [...new Set(config?.colorSub?.filter((rule) => rule.family === name).map((rule) => rule.label))];
        return subs.length ? subs.map((sub) => ({ family: name, sub })) : [{ family: name, sub: null }];
      });
      // One row per lightness class, bottom to top. The hue of a rule is left out: it would cut every row in two.
      const bands = {
        model: config?.valueClass.model ?? "hsl",
        rules: config?.valueClass.rules.map(({ label, lightness, saturation }) => ({ label, lightness, saturation })) ?? [],
      };
      const rows: Region[] = [];
      for (const cell of family && config ? regionsOf(bands, domainX, domainY).sort((a, b) => a.y - b.y) : []) {
        const below = rows.at(-1);
        if (below?.label === cell.label) below.height += cell.height;
        else rows.push(cell);
      }
      // A hue axis is drawn as an offset from its start, so 350° and 5° sit next to each other.
      const base = (domain: Domain) => (domain.hue ? 0 : domain.start);
      const scaled = view === "custom" || showScale;
      const tips = new Map<AxisKey, string>();
      const axisOf = (
        key: AxisKey,
        domain: Domain,
        text = (value: number) => (domain.hue ? `${Math.round((value + domain.start) % 360)}°` : String(Math.round(value))),
      ) => ({
        type: "value",
        show: scaled,
        name: axes[key].label,
        nameTextStyle: { color: muted, fontSize: 10 },
        min: base(domain),
        max: base(domain) + domain.span,
        axisLine: { show: true, lineStyle: { color: muted } },
        axisLabel: { color: muted, fontSize: 9, formatter: text },
        splitLine: { show: false },
        axisPointer: {
          show: scaled,
          snap: false,
          triggerTooltip: false,
          lineStyle: { color: muted, type: "dashed" },
          label: {
            fontSize: 10,
            formatter: ({ value }: { value: number }) => {
              const tip = `${axes[key].label}: ${text(Number(value))}`;
              // Also shown in the corner: on a zoomed map the axes may be scrolled out of view.
              tips.set(key, tip);
              if (readout.current) readout.current.textContent = [...tips.values()].join(" • ");
              return tip;
            },
          },
        },
      });
      // By color family the axes count columns and rows; these turn a position back into hue and lightness.
      const hueIn = (x: number) => {
        const part = Math.min(1, Math.max(0, (x - Math.floor(x) - 0.1) / 0.8));
        return `${Math.round((domainX.start + part * domainX.span) % 360)}°`;
      };
      const lightnessIn = (y: number) => {
        const index = Math.min(rows.length - 1, Math.floor(y));
        const row = rows[index];
        return row ? String(Math.round(domainY.start + (row.y + (y - index) * row.height) * domainY.span)) : "";
      };
      // Hue ticks at both margins of every column.
      const marks = columns.flatMap((_, index) => [index + 0.1, index + 0.9]);
      const familyGrid = { left: 48, right: showScale ? 64 : 28, top: 64, bottom: showScale ? 40 : 28 };
      const columnWidth = (size.width - familyGrid.left - familyGrid.right) / Math.max(1, columns.length);
      const rowHeight = (size.height - familyGrid.top - familyGrid.bottom) / Math.max(1, rows.length);
      const xOf = (fraction: number) => (family ? fraction * columns.length : base(domainX) + fraction * domainX.span);
      const yOf = (fraction: number) => (family ? fraction * rows.length : base(domainY) + fraction * domainY.span);
      const at = (x: number, y: number) => ({ coord: [xOf(x), yOf(y)] });

      // Areas have no fill, only a caption; lines separate them.
      const areas: object[] = [];
      const lines: object[] = [];
      const caption = (cell: Region, name: string, label: object) =>
        areas.push([{ ...at(cell.x, cell.y), name, label }, at(cell.x + cell.width, cell.y + cell.height)]);
      const separate = (regions: Region[]) => {
        for (const [x1, y1, x2, y2] of bordersOf(regions)) lines.push([at(x1, y1), at(x2, y2)]);
      };
      const pill = (tint: string) => ({
        color: token(`${tint}-foreground`),
        backgroundColor: token(tint),
        fontSize: 11,
        fontWeight: 600,
        padding: [3, 8],
        borderRadius: 999,
      });
      if (view === "custom") {
        lines.push({ xAxis: xOf(0.5) }, { yAxis: yOf(0.5) });
      } else if (config && family) {
        // Mockup: the names sit outside the plot, so no shade covers them.
        const plain = { color: muted, fontSize: 11, fontWeight: 500 };
        rows.forEach((row, index) => {
          caption({ label: row.label, x: 0, y: index / rows.length, width: 1, height: 1 / rows.length }, row.label.toUpperCase(), {
            position: "left",
            distance: 12,
            rotate: 90,
            align: "center",
            verticalAlign: "middle",
            width: rowHeight - 6,
            overflow: "break",
            lineHeight: 12,
            ...plain,
          });
          if (index) lines.push({ yAxis: index });
        });
        const width = 1 / columns.length;
        columns.forEach((column, index) => {
          if (column.sub)
            caption({ label: column.sub, x: index * width, y: 0, width, height: 1 }, column.sub.toUpperCase(), {
              position: "top",
              distance: 6,
              width: columnWidth - 4,
              overflow: "break",
              lineHeight: 13,
              ...plain,
              // Smaller letters in a narrow column, so one word is never cut in the middle.
              fontSize: columnWidth < 40 ? 7 : columnWidth < 50 ? 8 : columnWidth < 70 ? 9 : 11,
            });
          if (index) lines.push({ xAxis: index });
        });
        for (const name of families) {
          const first = columns.findIndex((column) => column.family === name);
          const span = columns.filter((column) => column.family === name).length;
          caption({ label: name, x: first * width, y: 0, width: span * width, height: 1 }, name.toUpperCase(), {
            position: "top",
            // Room for a sub name of two lines.
            distance: 36,
            ...plain,
            fontSize: columnWidth < 50 ? 9 : 11,
          });
        }
      } else if (config) {
        const regions = regionsOf(config.season, domainX, domainY);
        for (const cell of captionsOf(regions)) {
          // An area that touches no edge (neutral) keeps its name in the middle.
          const inner = cell.x > 0 && cell.y > 0 && cell.x + cell.width < 1 && cell.y + cell.height < 1;
          const corner = `inside${cell.y + cell.height / 2 > 0.5 ? "Top" : "Bottom"}${cell.x + cell.width / 2 < 0.5 ? "Left" : "Right"}`;
          caption(
            cell,
            cell.label.replace(/^./, (letter) => letter.toUpperCase()),
            {
              position: inner ? "inside" : corner,
              ...pill(SEASON_TINTS[cell.label] ?? "--muted"),
            },
          );
        }
        separate(regions);
      }

      option = {
        ...common,
        grid: family ? familyGrid : scaled ? { left: 48, right: 72, top: 40, bottom: 44 } : { left: 28, right: 28, top: 28, bottom: 28 },
        xAxis: family
          ? {
              ...axisOf(keyX, domainX, hueIn),
              name: "",
              min: 0,
              max: Math.max(1, columns.length),
              axisLine: { show: false },
              axisTick: { customValues: marks },
              axisLabel: {
                color: muted,
                fontSize: 9,
                hideOverlap: true,
                formatter: () => `${hueIn(0.1)} – ${hueIn(0.9)}`,
                customValues: columns.map((_, index) => index + 0.5),
              },
            }
          : axisOf(keyX, domainX),
        yAxis: family
          ? {
              ...axisOf(keyY, domainY, lightnessIn),
              name: "",
              position: "right",
              min: 0,
              max: Math.max(1, rows.length),
              interval: 1,
              axisLine: { show: false },
              axisTick: { show: false },
            }
          : axisOf(keyY, domainY),
        series: [
          {
            type: "scatter",
            data: dots([keyX, keyY], (values, shade) => {
              const y = base(domainY) + offsetOf(values[keyY], domainY);
              if (!family) return [base(domainX) + offsetOf(values[keyX], domainX), y];
              const level = offsetOf(values[keyY], domainY) / domainY.span;
              const index = Math.max(
                0,
                rows.findIndex((entry) => level <= entry.y + entry.height),
              );
              const row = rows[index] ?? { y: 0, height: 1 };
              // shortcut: a shade that no rule matches lands in the first column, the config page must require a catch-all rule.
              const color = config && classifyColor(shade.hex, config);
              const column = Math.max(
                0,
                columns.findIndex((entry) => entry.family === color?.colorFamily && entry.sub === color?.colorSub),
              );
              // The 10% margin keeps a shade off the column line.
              return [column + 0.1 + (0.8 * offsetOf(values[keyX], domainX)) / domainX.span, index + (level - row.y) / row.height];
            }),
            label,
            labelLayout,
            markArea: { silent: true, itemStyle: { color: "transparent" }, data: areas },
            // z below the scatter (2), so the lines pass behind the shades.
            markLine: { z: 1, silent: true, symbol: "none", label: { show: false }, lineStyle: { color: border, type: "solid" }, data: lines },
          },
        ],
      };
    }

    return option;
  }

  // Runs after every render: the option is cheap to build and ECharts diffs it.
  useEffect(() => {
    const instance = chart.current;
    const element = box.current;
    if (!instance || !element) return;
    instance.setOption(buildOption(element, { width: instance.getWidth(), height: instance.getHeight() }, true), true);
    instance.off("click");
    instance.on("click", (event) => {
      const id = (event.data as { id?: string } | undefined)?.id;
      if (id && id !== TARGET_ID) onOpen(id);
    });
  });

  return (
    <div className={`relative h-full w-full ${compact ? "min-h-72" : "min-h-140"}`}>
      <div ref={scroller} className={`absolute inset-0 ${zoom > 1 ? "cursor-grab overflow-auto active:cursor-grabbing" : "overflow-hidden"}`}>
        <div ref={box} style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }} />
      </div>
      {zoom > 1 && (
        <span
          ref={readout}
          className="pointer-events-none absolute bottom-5 left-3 rounded bg-foreground px-2 py-1 text-[10px] font-medium text-background empty:hidden"
        />
      )}
      {view === "season" &&
        SIDES.map(([side, position]) => (
          <span key={side} className={`pointer-events-none absolute text-[10px] font-medium tracking-wide text-muted-foreground ${position}`}>
            {side}
          </span>
        ))}
    </div>
  );
}
