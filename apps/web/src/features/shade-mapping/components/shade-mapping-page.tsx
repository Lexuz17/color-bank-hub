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
import { useMapping } from "../hooks/mapping-queries";
import { mapImageWithFooter } from "../utils/map-image";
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

// Shades picked in Color Database "Map selected". Read once, then removed so a reload starts empty.
function takePreselectedShades(): Shade[] {
  try {
    const cached = sessionStorage.getItem("color_bank_preselected_shades");
    sessionStorage.removeItem("color_bank_preselected_shades");
    const parsed: unknown = cached ? JSON.parse(cached) : [];
    return Array.isArray(parsed) ? (parsed as Shade[]) : [];
  } catch {
    return [];
  }
}

export function ShadeMappingPage() {
  const formats = useProductFormats();
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [itemId, setItemId] = useState<number | null>(null);
  const [pairItemId, setPairItemId] = useState<number | null>(null);
  const [selectedShades, setSelectedShades] = useState(new Map<string, Shade>());
  const [generated, setGenerated] = useState(false);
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

  const [mapName, setMapName] = useState("Shade Map");
  const [notes, setNotes] = useState("");
  const [saveOpen, setSaveOpen] = useState(false);
  // The saved map being edited. Without it, Save creates a new map.
  const [mappingId, setMappingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<MapView>("season");
  const [axisX, setAxisX] = useState<AxisKey>("lchC");
  const [axisY, setAxisY] = useState<AxisKey>("hslL");
  const [showPhoto, setShowPhoto] = useState(false);
  const [showScale, setShowScale] = useState(false);
  const [hideProductName, setHideProductName] = useState(false);
  const activeConfig = useActiveConfig(generated ? itemId : null);

  const session = useSession();
  const routeSearch = useSearch({ strict: false }) as { itemId?: number; productId?: string; mappingId?: string };
  // The URL decides how the page opens:
  // saved     = My Mappings, a saved map (?mappingId)
  // auto      = My Mappings, automatic map of one product (?productId&itemId)
  // selection = Color Database "Map selected" (shades in sessionStorage), or a plain visit
  const openMode = routeSearch.mappingId ? "saved" : routeSearch.productId ? "auto" : "selection";
  const savedMapping = useMapping(openMode === "saved" ? (routeSearch.mappingId ?? null) : null);
  // shortcut: first 100 shades (API page limit), page through them when one product passes 100.
  const brandShades = useShades(
    { productId: routeSearch.productId, productFormatItemId: routeSearch.itemId, pageSize: 100 },
    openMode === "auto" && !!routeSearch.itemId,
  );

  // Fill the starting state once. After that only the user changes it,
  // so a refetch or another query's cache never overwrites the selection.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;

    if (openMode === "saved") {
      const mapping = savedMapping.data;
      if (!mapping) return; // still loading
      setMappingId(mapping.id);
      setItemId(mapping.productFormatItemId);
      setPairItemId(otherItemId(mapping.shades, mapping.productFormatItemId));
      setSelectedShades(new Map(mapping.shades.map((shade) => [shade.id, shade])));
      setMapName(mapping.name);
      setNotes(mapping.notes ?? "");
      setViewMode(mapping.viewMode);
      if (mapping.axisX && mapping.axisY) {
        setAxisX(mapping.axisX as AxisKey);
        setAxisY(mapping.axisY as AxisKey);
      }
      setShowPhoto(mapping.showPhoto);
      setHideProductName(mapping.hideProductName);
      setGenerated(true);
    }

    if (openMode === "auto") {
      const shades = brandShades.data?.items;
      if (!shades) return; // still loading
      if (routeSearch.itemId) setItemId(routeSearch.itemId);
      if (shades[0]) {
        setSelectedShades(new Map(shades.map((shade) => [shade.id, shade])));
        setMapName(`${shades[0].brand.name} — ${shades[0].formatItem.name}`);
        setGenerated(true);
      }
    }

    if (openMode === "selection") {
      const preselected = takePreselectedShades();
      if (preselected.length) {
        setSelectedShades(new Map(preselected.map((shade) => [shade.id, shade])));
        setGenerated(true);
      }
      const startItemId = routeSearch.itemId ?? preselected[0]?.formatItem.id;
      if (startItemId) {
        setItemId(startItemId);
        setPairItemId(otherItemId(preselected, startItemId));
      }
    }

    opened.current = true;
  }, [openMode, routeSearch.itemId, savedMapping.data, brandShades.data]);

  useEffect(() => {
    if (itemId && formats.data && !categoryId) {
      for (const format of formats.data) {
        if (format.items.some((item) => item.id === itemId)) {
          setCategoryId(format.id);
          break;
        }
      }
    }
  }, [itemId, formats.data, categoryId]);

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

  function downloadMap() {
    try {
      const map = mapRef.current?.canvas();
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
            <h2 className="border-b px-4 py-3 text-[10px] font-medium tracking-wide">PRODUCT DETAIL</h2>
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
              setCategoryId(id);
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
              <Button size="sm" variant="outline" disabled={!generated} onClick={downloadMap}>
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
