import type { ProductFormat } from "@color-bank-hub/contracts/catalog";
import type { MappingDetail } from "@color-bank-hub/contracts/mapping";
import type { Shade } from "@color-bank-hub/contracts/shade";
import { useSearch } from "@tanstack/react-router";
import { Download, Eye, EyeOff, Info, Maximize, RotateCcw, Save, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { PageShell } from "@/components/layout/page-shell";
import { ProductDetailPanel } from "@/components/shared/product-detail-panel";
import { ApiError } from "@/components/shared/request-feedback";
import { EmptyState, LoadingState } from "@/components/shared/workspace-components";
import { Button } from "@/components/ui/button";
import { useActiveConfig } from "@/api/classification-configs/classification-config-queries";
import { useProductFormats } from "@/api/product-formats/product-format-queries";
import { useShade, useShades, useSimilarShades } from "@/api/shades/shade-queries";
import { type AxisKey, axes } from "@/components/shared/map-axes";
import { MapToolbar } from "./map-toolbar";
import { MappingSidebar } from "./mapping-sidebar";
import { SaveMappingDialog } from "./save-mapping-dialog";
import { type MapView, ShadeMap, type ShadeMapHandle } from "@/components/shared/shade-map";
import { useCreateMapping, useUpdateMapping } from "../hooks/mapping-mutations";
import { useMapping } from "@/api/mappings/mapping-queries";
import { MAP_IMAGE, mapImageWithFooter } from "../utils/map-image";
import { useSession } from "@/features/auth/hooks/use-session";
import { formatDateTime, formatFileTimestamp } from "@/lib/date";

const viewLabels: Record<Exclude<MapView, "custom">, string> = {
  season: "By season",
  color_family: "By color family",
  hue_circle: "Hue circle",
};

const maxZoom = 6;

// "ΔH 3.6° · ΔL 1.6": how far a similar shade is on the two factors the API ranks by.
function gapBetween(from: Shade, to: Shade) {
  if (from.lchH === null || from.lchL === null || to.lchH === null || to.lchL === null) return undefined;
  const turn = Math.abs(from.lchH - to.lchH) % 360;
  return `ΔH ${Math.min(turn, 360 - turn).toFixed(1)}° · ΔL ${Math.abs(from.lchL - to.lchL).toFixed(1)}`;
}

function otherItemId(shades: Shade[], itemId: number) {
  return shades.find((shade) => shade.formatItem.id !== itemId)?.formatItem.id ?? null;
}

/** The category holding a format item, so the sidebar opens on it. */
function categoryOf(formats: ProductFormat[] | undefined, itemId: number | null) {
  if (!formats || !itemId) return null;
  return formats.find((format) => format.items.some((item) => item.id === itemId))?.id ?? null;
}

// Shades picked in Color Database "Map selected".
const preselectedKey = "color_bank_preselected_shades";

function readPreselectedShades(): Shade[] {
  try {
    const cached = sessionStorage.getItem(preselectedKey);
    const parsed: unknown = cached ? JSON.parse(cached) : [];
    return Array.isArray(parsed) ? (parsed as Shade[]) : [];
  } catch {
    return [];
  }
}

/** What the map shows when the page opens. From there only the user changes it. */
interface StartState {
  /** The saved map being edited. Without it, Save creates a new map. */
  mappingId: string | null;
  itemId: number | null;
  pairItemId: number | null;
  shades: Shade[];
  generated: boolean;
  name: string;
  notes: string;
  viewMode: MapView;
  axisX: AxisKey;
  axisY: AxisKey;
  showPhoto: boolean;
  hideProductName: boolean;
}

const blankStart: StartState = {
  mappingId: null,
  itemId: null,
  pairItemId: null,
  shades: [],
  generated: false,
  name: "Shade Map",
  notes: "",
  viewMode: "season",
  axisX: "lchC",
  axisY: "hslL",
  showPhoto: false,
  hideProductName: false,
};

/** My Mappings: a saved map, as it was saved. */
function startFromMapping(mapping: MappingDetail): StartState {
  const start: StartState = {
    ...blankStart,
    mappingId: mapping.id,
    itemId: mapping.productFormatItemId,
    pairItemId: otherItemId(mapping.shades, mapping.productFormatItemId),
    shades: mapping.shades,
    generated: true,
    name: mapping.name,
    notes: mapping.notes ?? "",
    viewMode: mapping.viewMode,
    showPhoto: mapping.showPhoto,
    hideProductName: mapping.hideProductName,
  };
  // Only maps saved in the custom view have axes.
  if (mapping.axisX && mapping.axisY) {
    start.axisX = mapping.axisX as AxisKey;
    start.axisY = mapping.axisY as AxisKey;
  }
  return start;
}

/** My Mappings: the automatic map of one product's shades. */
function startFromProduct(shades: Shade[], itemId: number): StartState {
  const first = shades[0];
  if (!first) return { ...blankStart, itemId };
  return { ...blankStart, itemId, shades, generated: true, name: `${first.brand.name} — ${first.formatItem.name}` };
}

/** Color Database "Map selected", or a plain visit with nothing picked. */
function startFromSelection(shades: Shade[], routeItemId: number | undefined): StartState {
  const itemId = routeItemId ?? shades[0]?.formatItem.id ?? null;
  return {
    ...blankStart,
    itemId,
    pairItemId: itemId ? otherItemId(shades, itemId) : null,
    shades,
    generated: shades.length > 0,
  };
}

/** Loads what the page opens with, then starts the workspace from it once. */
export function ShadeMappingPage() {
  const { mappingId, productId, itemId } = useSearch({ strict: false }) as { itemId?: number; productId?: string; mappingId?: string };
  // The URL decides how the page opens:
  // mappingId          = My Mappings, a saved map
  // productId + itemId = My Mappings, automatic map of one product
  // neither            = Color Database "Map selected" (shades in sessionStorage), or a plain visit
  const savedMapping = useMapping(mappingId ?? null);
  // shortcut: first 100 shades (API page limit), page through them when one product passes 100.
  const productShades = useShades({ productId, productFormatItemId: itemId, pageSize: 100 }, !mappingId && !!productId && !!itemId);
  // Read during the first render only; removed after, so a reload starts empty.
  const [preselected] = useState(readPreselectedShades);
  useEffect(() => {
    sessionStorage.removeItem(preselectedKey);
  }, []);

  const loading = mappingId ? savedMapping : productId && itemId ? productShades : null;
  if (loading?.isPending) {
    return (
      <PageShell section="Shade Mapping" wideSidebar>
        <LoadingState label="Opening map…" />
      </PageShell>
    );
  }
  if (loading?.isError) {
    return (
      <PageShell section="Shade Mapping" wideSidebar>
        <div className="p-3">
          <ApiError error={loading.error} retry={() => void loading.refetch()} />
        </div>
      </PageShell>
    );
  }

  // The key starts the workspace again when the URL opens another map.
  if (mappingId && savedMapping.data) {
    return <ShadeMappingWorkspace key={mappingId} start={startFromMapping(savedMapping.data)} />;
  }
  if (productId && itemId && productShades.data) {
    return <ShadeMappingWorkspace key={`${productId}:${itemId}`} start={startFromProduct(productShades.data.items, itemId)} />;
  }
  return <ShadeMappingWorkspace key="selection" start={startFromSelection(preselected, itemId)} />;
}

function ShadeMappingWorkspace({ start }: { start: StartState }) {
  const formats = useProductFormats();
  const [itemId, setItemId] = useState(start.itemId);
  const [pairItemId, setPairItemId] = useState(start.pairItemId);
  // The category the user picked; until then, the one holding the start format.
  const [pickedCategoryId, setPickedCategoryId] = useState<number | null>(null);
  const categoryId = pickedCategoryId ?? categoryOf(formats.data, itemId);
  const [selectedShades, setSelectedShades] = useState(() => new Map(start.shades.map((shade) => [shade.id, shade])));
  const [generated, setGenerated] = useState(start.generated);
  const [activeId, setActiveId] = useState<string | null>(null);
  const shadeDetail = useShade(activeId);
  const activeShade = shadeDetail.data;
  const similarShades = useSimilarShades(activeId);

  const [zoom, setZoom] = useState(1);
  const stageRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<ShadeMapHandle>(null);
  const createMapping = useCreateMapping();
  const updateMapping = useUpdateMapping();
  const wheelZoom = useCallback((factor: number) => setZoom((current) => Math.min(maxZoom, Math.max(1, current * factor))), []);

  const [mapName, setMapName] = useState(start.name);
  const [notes, setNotes] = useState(start.notes);
  const [saveOpen, setSaveOpen] = useState(false);
  const [mappingId, setMappingId] = useState(start.mappingId);
  const [viewMode, setViewMode] = useState(start.viewMode);
  const [axisX, setAxisX] = useState(start.axisX);
  const [axisY, setAxisY] = useState(start.axisY);
  const [showPhoto, setShowPhoto] = useState(start.showPhoto);
  const [showScale, setShowScale] = useState(false);
  const [hideProductName, setHideProductName] = useState(start.hideProductName);
  const activeConfig = useActiveConfig(generated ? itemId : null);

  const session = useSession();

  function changeSelectedShades(next: Map<string, Shade>) {
    setSelectedShades(next);
    setGenerated(false);
  }

  function saveMapping(name: string, notes: string) {
    if (!itemId) return;
    setMapName(name);
    setNotes(notes);
    const input = {
      name,
      notes,
      productFormatItemId: itemId,
      shadeIds: [...selectedShades.keys()],
      viewMode,
      axisX,
      axisY,
      showPhoto,
      hideProductName,
    };
    if (mappingId) updateMapping.mutate({ id: mappingId, input }, { onSuccess: () => setSaveOpen(false) });
    else
      createMapping.mutate(input, {
        onSuccess: (mapping) => {
          setMappingId(mapping.id);
          setSaveOpen(false);
        },
      });
  }

  async function downloadMap() {
    try {
      const map = await mapRef.current?.canvas(MAP_IMAGE.width, MAP_IMAGE.height, MAP_IMAGE.scale);
      if (!map) return;
      const shades = [...selectedShades.values()];
      const format = formats.data?.find((category) => category.id === categoryId);
      const itemNames = format?.items
        .filter((formatItem) => formatItem.id === itemId || formatItem.id === pairItemId)
        .map((formatItem) => formatItem.name);
      const brandCount = new Set(shades.map((shade) => shade.brand.id)).size;
      const view = viewMode === "custom" ? `${axes[axisY].label} vs ${axes[axisX].label}` : viewLabels[viewMode];
      const userName = session.data?.user.name;
      const now = new Date().toISOString();
      const link = document.createElement("a");
      link.href = mapImageWithFooter(map, {
        title: mapName || "Shade Map",
        details: [
          [format?.name, itemNames?.join(" + ")].filter(Boolean).join(" › "),
          `${shades.length} ${shades.length === 1 ? "shade" : "shades"}`,
          `${brandCount} ${brandCount === 1 ? "brand" : "brands"}`,
          view,
          zoom > 1 && "Zoomed area",
        ]
          .filter(Boolean)
          .join(" · "),
        generated: `Generated ${formatDateTime(now)} WIB${userName ? ` by ${userName}` : ""}`,
      });
      link.download = `${mapName || "Shade Map"} ${formatFileTimestamp(now)}.png`;
      link.click();
    } catch {
      // A canvas that drew an image from another server cannot be exported.
      toast.error("Could not download the map with photos. Turn off view photo and try again.");
    }
  }

  return (
    <PageShell
      section="Shade Mapping"
      wideSidebar
      detailPanel={
        shadeDetail.isFetching ? (
          <LoadingState label="Loading shade profile…" />
        ) : shadeDetail.isError ? (
          <div className="p-3">
            <ApiError error={shadeDetail.error} retry={() => void shadeDetail.refetch()} />
          </div>
        ) : activeShade ? (
          <ProductDetailPanel
            key={activeShade.id}
            shade={{
              brand: activeShade.brand.name,
              product: activeShade.product.name,
              shade: activeShade.name,
              hex: activeShade.hex,
              undertone: activeShade.undertone,
              season: activeShade.season,
              hueMunsell: activeShade.hueMunsell,
              valueClass: activeShade.valueClass,
              chromaClass: activeShade.chromaClass,
              similarLoading: similarShades.isPending,
              similarShades: (similarShades.data ?? []).map((shade) => ({
                id: shade.id,
                brand: shade.brand.name,
                product: shade.product.name,
                shade: shade.name,
                hex: shade.hex,
                lipPhotoUrl: shade.lipPhotoUrl,
                gap: gapBetween(activeShade, shade),
              })),
              format: activeShade.formatItem.name,
              tags: [],
              benchmarkedTo: activeShade.benchmarkedTo?.map((ref) => `${ref.brand} ${ref.product} ${ref.name}`),
              benchmarkFor: activeShade.benchmarkFor?.map((ref) => `${ref.brand} ${ref.product} ${ref.name}`),
              ingredients: activeShade.ingredientsInci ?? undefined,
              mayContain: activeShade.mayContain ?? undefined,
              composition: activeShade.composition ?? undefined,
              lipPhotoUrl: activeShade.lipPhotoUrl ?? undefined,
              swatchPhotoUrl: activeShade.swatchPhotoUrl ?? undefined,
            }}
          />
        ) : (
          <div className="flex h-full flex-col">
            <h2 className="border-b px-4 py-3 text-[10px] font-medium tracking-wide">SHADE DETAIL</h2>
            <p className="flex flex-1 flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
              <Info className="size-5" />
              Click a shade on the map
            </p>
          </div>
        )
      }
      sidebar={
        formats.isPending ? (
          <LoadingState />
        ) : formats.isError ? (
          <p className="p-3 text-[11px] text-destructive">Could not load product formats.</p>
        ) : (
          <MappingSidebar
            formats={formats.data}
            categoryId={categoryId}
            itemId={itemId}
            pairItemId={pairItemId}
            onCategoryChange={(id) => {
              setPickedCategoryId(id);
              setItemId(null);
              setPairItemId(null);
            }}
            onItemChange={(id, pairId) => {
              setItemId(id);
              setPairItemId(pairId);
            }}
            selected={selectedShades}
            onSelectedChange={changeSelectedShades}
            generated={generated}
            onGenerate={() => setGenerated(true)}
            activeId={activeId}
            onOpenShade={(shade) => setActiveId(shade.id)}
          />
        )
      }
    >
      <div className="flex h-full flex-col">
        <MapToolbar
          name={mapName}
          onNameChange={setMapName}
          view={viewMode}
          onViewChange={setViewMode}
          axisX={axisX}
          axisY={axisY}
          onAxesChange={(x, y) => {
            setAxisX(x);
            setAxisY(y);
            setViewMode("custom");
          }}
          showPhoto={showPhoto}
          onShowPhotoChange={setShowPhoto}
          showScale={showScale}
          onShowScaleChange={setShowScale}
        />
        {/* Full screen shows the map and its button bar. */}
        <div ref={stageRef} className="flex min-h-0 flex-1 flex-col bg-card">
          <div className="relative min-h-140 flex-1">
            {generated ? (
              <div className="absolute inset-0">
                <ShadeMap
                  ref={mapRef}
                  zoom={zoom}
                  onWheelZoom={wheelZoom}
                  shades={[...selectedShades.values()]}
                  view={viewMode}
                  axisX={axisX}
                  axisY={axisY}
                  config={activeConfig.data}
                  showPhoto={showPhoto}
                  showScale={showScale}
                  hideProductName={hideProductName}
                  activeId={activeId}
                  onOpen={setActiveId}
                />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <EmptyState />
              </div>
            )}
          </div>
          <div className="flex shrink-0 items-center justify-end gap-3 overflow-x-auto border-t px-5 py-2 text-[11px] text-destructive">
            {generated && activeConfig.isError && <p className="mr-auto">region cut-offs unavailable</p>}
            <div className="flex shrink-0 gap-1.5">
              <Button size="sm" variant="outline" onClick={() => setHideProductName(!hideProductName)}>
                {hideProductName ? <Eye /> : <EyeOff />}
                {hideProductName ? "show product name" : "hide product name"}
              </Button>
              <Button size="sm" variant="outline" disabled={zoom === 1} onClick={() => setZoom(1)}>
                <RotateCcw />
                reset
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!generated || createMapping.isPending || updateMapping.isPending}
                onClick={() => setSaveOpen(true)}
              >
                <Save />
                save
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label="Zoom in"
                disabled={!generated || zoom >= maxZoom}
                onClick={() => setZoom(Math.min(maxZoom, zoom + 0.5))}
              >
                <ZoomIn />
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label="Zoom out"
                disabled={!generated || zoom <= 1}
                onClick={() => setZoom(Math.max(1, zoom - 0.5))}
              >
                <ZoomOut />
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-label="Full screen"
                onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : stageRef.current?.requestFullscreen())}
              >
                <Maximize />
              </Button>
              <Button size="sm" variant="outline" disabled={!generated} onClick={() => void downloadMap()}>
                <Download />
                download
              </Button>
            </div>
          </div>
        </div>
      </div>
      {saveOpen && (
        <SaveMappingDialog
          initialName={mapName}
          initialNotes={notes}
          saving={createMapping.isPending || updateMapping.isPending}
          onSave={saveMapping}
          onClose={() => setSaveOpen(false)}
        />
      )}
    </PageShell>
  );
}
