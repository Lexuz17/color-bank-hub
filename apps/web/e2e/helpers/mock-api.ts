import type { Page, Route } from "@playwright/test";

export const mockBrands = [
  {
    id: "brand-1",
    name: "Color Lab Studio",
    isOwn: true,
  },
  {
    id: "brand-2",
    name: "Aura Cosmetics",
    isOwn: false,
  },
];

export const mockFormats = [
  {
    id: 1,
    name: "Lips",
    allowCrossBaseBenchmark: false,
    count: 5,
    items: [
      {
        id: 1,
        productFormatId: 1,
        name: "Matte Lipstick",
        code: "LIP-MATTE",
        baseType: "Semisolid",
        count: 3,
      },
      {
        id: 2,
        productFormatId: 1,
        name: "Lip Velvet",
        code: "V",
        baseType: "Semisolid",
        count: 2,
      },
    ],
  },
  {
    id: 2,
    name: "Face",
    allowCrossBaseBenchmark: false,
    count: 5,
    items: [
      {
        id: 3,
        productFormatId: 2,
        name: "Silk Foundation",
        code: "FACE-FND",
        baseType: "Emulsion",
        count: 4,
      },
      {
        id: 6,
        productFormatId: 2,
        name: "Powder Foundation",
        code: "FPD",
        baseType: "Powder",
        count: 1,
      },
    ],
  },
  {
    id: 3,
    name: "Blush",
    allowCrossBaseBenchmark: true,
    count: 2,
    items: [
      { id: 4, productFormatId: 3, name: "Powder Blush", code: "BP", baseType: "Powder", count: 1 },
      { id: 5, productFormatId: 3, name: "Liquid Blush", code: "BL", baseType: "Emulsion", count: 1 },
    ],
  },
];

export const mockProducts = [
  {
    id: "prod-1",
    brandId: "brand-1",
    productFormatItemId: 1,
    name: "Velvet Satin Lipstick",
    baseType: "oil",
  },
  {
    id: "prod-2",
    brandId: "brand-2",
    productFormatItemId: 3,
    name: "Skin Glow Foundation",
    baseType: "emulsion",
  },
];

export const mockShades = [
  {
    id: "shade-1",
    productId: "prod-1",
    sku: "CV-01",
    name: "Crimson Velvet",
    hex: "#aa6d78",
    undertone: "cool" as const,
    season: "winter" as const,
    colorFamily: "Red",
    valueClass: "Medium",
    chromaClass: "Vivid",
    hslH: 349,
    hslS: 28,
    hslL: 55,
    lchL: 55.2,
    lchC: 30.1,
    lchH: 12.4,
    labA: 24.8,
    labB: 10.6,
    lipPhotoUrl: null,
    swatchPhotoUrl: null,
    ingredientsInci: "Dimethicone, Silica, Red 7 Lake",
    mayContain: null,
    composition: [{ name: "Red 7 Lake", percentage: 5.5 }],
    brand: { id: "brand-1", name: "Color Lab Studio", isOwn: true },
    product: {
      id: "prod-1",
      brandId: "brand-1",
      productFormatItemId: 1,
      name: "Velvet Satin Lipstick",
      baseType: "oil",
    },
    formatItem: {
      id: 1,
      productFormatId: 1,
      name: "Matte Lipstick",
      code: "LIP-MATTE",
      baseType: "Semisolid",
      count: 3,
    },
  },
  {
    id: "shade-2",
    productId: "prod-1",
    sku: "SC-02",
    name: "Solar Coral",
    hex: "#e07a5f",
    undertone: "warm" as const,
    season: "summer" as const,
    colorFamily: "Orange",
    valueClass: "Light",
    chromaClass: "Vivid",
    hslH: 13,
    hslS: 69,
    hslL: 62,
    lchL: 62.4,
    lchC: 53.2,
    lchH: 45.5,
    labA: 38.3,
    labB: 29.7,
    lipPhotoUrl: null,
    swatchPhotoUrl: null,
    ingredientsInci: "Dimethicone, Silica, Red 7 Lake",
    mayContain: null,
    composition: [{ name: "Yellow 6 Lake", percentage: 3.2 }],
    brand: { id: "brand-1", name: "Color Lab Studio", isOwn: true },
    product: {
      id: "prod-1",
      brandId: "brand-1",
      productFormatItemId: 1,
      name: "Velvet Satin Lipstick",
      baseType: "oil",
    },
    formatItem: {
      id: 1,
      productFormatId: 1,
      name: "Matte Lipstick",
      code: "LIP-MATTE",
      baseType: "Semisolid",
      count: 3,
    },
  },
  {
    id: "shade-3",
    productId: "prod-2",
    sku: "SGF-03",
    name: "Golden Honey",
    hex: "#d4a373",
    undertone: "warm" as const,
    season: "autumn" as const,
    colorFamily: "Beige",
    valueClass: "Medium",
    chromaClass: "Muted",
    hslH: 30,
    hslS: 55,
    hslL: 64,
    lchL: 68.8,
    lchC: 32.6,
    lchH: 73.2,
    labA: 8.1,
    labB: 27.2,
    lipPhotoUrl: null,
    swatchPhotoUrl: null,
    ingredientsInci: "Aqua, Dimethicone, Iron Oxides",
    mayContain: null,
    composition: [{ name: "Iron Oxides", percentage: 4.0 }],
    brand: { id: "brand-2", name: "Aura Cosmetics", isOwn: false },
    product: {
      id: "prod-2",
      brandId: "brand-2",
      productFormatItemId: 3,
      name: "Skin Glow Foundation",
      baseType: "emulsion",
    },
    formatItem: {
      id: 3,
      productFormatId: 2,
      name: "Silk Foundation",
      code: "FACE-FND",
      baseType: "Emulsion",
      count: 4,
    },
  },
  {
    id: "shade-4",
    productId: "prod-2",
    sku: "SGF-04",
    name: "Verdant Neutral",
    hex: "#82a16b",
    undertone: "neutral" as const,
    season: "spring" as const,
    hueMunsell: "5GY",
    colorFamily: "Green",
    valueClass: "Light",
    chromaClass: "Muted",
    hslH: 94,
    hslS: 22,
    hslL: 54,
    lchL: 61.5,
    lchC: 31.4,
    lchH: 129.8,
    labA: -18.7,
    labB: 24.5,
    lipPhotoUrl: null,
    swatchPhotoUrl: null,
    ingredientsInci: "Aqua, Dimethicone, Iron Oxides",
    mayContain: null,
    composition: [{ name: "Iron Oxides", percentage: 4.0 }],
    brand: { id: "brand-2", name: "Aura Cosmetics", isOwn: false },
    product: {
      id: "prod-2",
      brandId: "brand-2",
      productFormatItemId: 3,
      name: "Skin Glow Foundation",
      baseType: "emulsion",
    },
    formatItem: {
      id: 3,
      productFormatId: 2,
      name: "Silk Foundation",
      code: "FACE-FND",
      baseType: "Emulsion",
      count: 4,
    },
  },
];

mockShades.push(
  {
    ...mockShades[0],
    id: "shade-5",
    productId: "prod-3",
    sku: "PB-01",
    name: "Powder Blush Sample",
    hex: "#c77d8d",
    product: { id: "prod-3", brandId: "brand-1", productFormatItemId: 4, name: "Powder Blush Sample", baseType: "Powder" },
    formatItem: mockFormats[2].items[0],
  },
  {
    ...mockShades[0],
    id: "shade-6",
    productId: "prod-4",
    sku: "LB-01",
    name: "Liquid Blush Sample",
    hex: "#db786f",
    product: { id: "prod-4", brandId: "brand-1", productFormatItemId: 5, name: "Liquid Blush Sample", baseType: "Emulsion" },
    formatItem: mockFormats[2].items[1],
  },
  {
    ...mockShades[0],
    id: "shade-7",
    productId: "prod-5",
    sku: "LV-01",
    name: "Lip Velvet Sample",
    hex: "#a6586c",
    product: { id: "prod-5", brandId: "brand-1", productFormatItemId: 2, name: "Lip Velvet Sample", baseType: "Semisolid" },
    formatItem: mockFormats[0].items[1],
  },
  {
    ...mockShades[2],
    id: "shade-8",
    productId: "prod-6",
    sku: "FP-01",
    name: "Powder Foundation Sample",
    hex: "#bdad96",
    product: { id: "prod-6", brandId: "brand-2", productFormatItemId: 6, name: "Powder Foundation Sample", baseType: "Powder" },
    formatItem: mockFormats[1].items[1],
  },
);

export const mockReports = [
  {
    id: "rep-00000001",
    brandId: "brand-1",
    shadeId: "shade-1",
    description: "Sample #44 displays noticeable yellow shift vs master swatch.",
    priority: "high" as const,
    status: "pending" as const,
    createdAt: "2026-01-15T10:00:00Z",
    resolvedAt: null,
    attachmentUrls: [],
  },
];

export const mockRequests = [
  {
    id: "req-00000001",
    type: "benchmark_matching" as const,
    priority: "high" as const,
    description: "Targeting Q3 launch campaign",
    brandNameNew: "Color Lab Studio",
    productNameNew: "Velvet Satin Lipstick",
    shadeNameNew: "Autumn Rose",
    autoName: "Autumn Rose Formulation",
    productFormatItemId: 1,
    targetHex: "#c85a6a",
    targetDeltaE: "1.0",
    status: "pending" as const,
    requestedBy: "user-1",
    assignedTo: null,
    season: "autumn" as const,
    declineReason: null,
    resultPhotoUrl: null,
    resultNotes: null,
    ingredientsInci: null,
    composition: null,
    createdAt: "2026-02-01T12:00:00Z",
    updatedAt: "2026-02-01T12:00:00Z",
    brand: { id: "brand-1", name: "Color Lab Studio", isOwn: true },
    formatItem: {
      id: 1,
      productFormatId: 1,
      name: "Matte Lipstick",
      code: "LIP-MATTE",
      count: 3,
    },
    shade: null,
  },
];

export async function setupApiMocks(page: Page, { authenticated = true }: { authenticated?: boolean } = {}) {
  await page.route("**/api/**", async (route: Route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const pathname = url.pathname.replace(/^\/api/, "");

    // Better Auth session lookup used by the authenticated route guard.
    if (pathname === "/auth/get-session" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(
          authenticated
            ? {
                session: {
                  id: "session-1",
                  userId: "user-1",
                  token: "test-session-token",
                  expiresAt: "2099-01-01T00:00:00.000Z",
                  createdAt: "2026-01-01T00:00:00.000Z",
                  updatedAt: "2026-01-01T00:00:00.000Z",
                },
                user: {
                  id: "user-1",
                  name: "Test User",
                  email: "admin@dev.local",
                  emailVerified: true,
                  image: null,
                  createdAt: "2026-01-01T00:00:00.000Z",
                  updatedAt: "2026-01-01T00:00:00.000Z",
                  role: "admin",
                  status: "active",
                },
              }
            : null,
        ),
      });
    }

    // GET /brands, POST /brands
    if (pathname === "/brands") {
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: mockBrands }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newBrand = {
          id: `brand-${Date.now()}`,
          name: body.name,
          isOwn: !!body.isOwn,
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newBrand }),
        });
      }
    }

    // GET /product-formats, POST /product-formats
    if (pathname === "/product-formats") {
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: mockFormats }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newFormat = {
          id: Date.now(),
          name: body.name,
          count: body.items.length,
          items: body.items.map((item: { name: string; code: string }, index: number) => ({
            id: Date.now() + index,
            productFormatId: Date.now(),
            name: item.name,
            code: item.code,
            count: 0,
          })),
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newFormat }),
        });
      }
    }

    // GET /products, POST /products
    if (pathname === "/products") {
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: mockProducts }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newProduct = {
          id: `prod-${Date.now()}`,
          ...body,
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newProduct }),
        });
      }
    }

    if (pathname === "/shades/filter-options" && method === "GET") {
      const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => !!value))].sort();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            brandName: unique(mockShades.map((shade) => shade.brand.name)),
            productName: unique(mockShades.map((shade) => shade.product.name)),
            formatName: unique(mockShades.map((shade) => shade.formatItem?.name)),
            undertones: unique(mockShades.map((shade) => shade.undertone)),
            seasons: unique(mockShades.map((shade) => shade.season)),
            hueMunsells: unique(mockShades.map((shade) => shade.hueMunsell)),
            colorFamilies: unique(mockShades.map((shade) => shade.colorFamily)),
            valueClasses: unique(mockShades.map((shade) => shade.valueClass)),
            chromaClasses: unique(mockShades.map((shade) => shade.chromaClass)),
          },
        }),
      });
    }

    // GET /shades/:id, PATCH /shades/:id
    const shadeIdMatch = pathname.match(/^\/shades\/([^/]+)$/);
    if (shadeIdMatch) {
      const shadeId = shadeIdMatch[1];
      const found = mockShades.find((s) => s.id === shadeId) || mockShades[0];
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: found }),
        });
      }
      if (method === "PATCH") {
        const body = route.request().postDataJSON();
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: { ...found, ...body } }),
        });
      }
    }

    // GET /shades, POST /shades
    if (pathname === "/shades") {
      if (method === "GET") {
        const search = url.searchParams.get("search")?.toLowerCase();
        const productFormatId = url.searchParams.get("productFormatId");
        const productFormatItemId = url.searchParams.get("productFormatItemId");
        const itemIds = url.searchParams.get("productFormatItemIds")?.split(",").map(Number);
        const terms = (key: string) =>
          url.searchParams
            .get(key)
            ?.split(",")
            .map((value) => value.trim().toLowerCase())
            .filter(Boolean) ?? [];
        const includesTerm = (value: string | null | undefined, values: string[]) =>
          values.length === 0 || values.some((term) => value?.toLowerCase().includes(term));
        let items = [...mockShades];
        if (search) {
          items = items.filter((s) => [s.name, s.sku, s.hex, s.product.name, s.brand.name].some((value) => value?.toLowerCase().includes(search)));
        }
        if (productFormatId) {
          items = items.filter((s) => s.formatItem?.productFormatId === Number(productFormatId));
        }
        if (productFormatItemId) {
          items = items.filter((s) => s.formatItem?.id === Number(productFormatItemId));
        }
        if (itemIds?.length) items = items.filter((s) => itemIds.includes(s.formatItem?.id ?? 0));
        items = items.filter(
          (s) =>
            includesTerm(s.brand.name, terms("brandName")) &&
            includesTerm(s.product.name, terms("productName")) &&
            includesTerm(s.formatItem?.name, terms("formatName")) &&
            includesTerm(s.undertone, terms("undertones")) &&
            includesTerm(s.season, terms("seasons")) &&
            includesTerm(s.hueMunsell, terms("hueMunsells")) &&
            includesTerm(s.colorFamily, terms("colorFamilies")) &&
            includesTerm(s.valueClass, terms("valueClasses")) &&
            includesTerm(s.chromaClass, terms("chromaClasses")),
        );
        const sort = url.searchParams.get("sort");
        const direction = url.searchParams.get("direction") === "desc" ? -1 : 1;
        const sortValue = (shade: (typeof mockShades)[number]) => {
          switch (sort) {
            case "brand":
              return shade.brand.name;
            case "product":
              return shade.product.name;
            case "format":
              return shade.formatItem?.name;
            case "season":
              return shade.season;
            case "undertone":
              return shade.undertone;
            default:
              return shade.name;
          }
        };
        items.sort((a, b) => String(sortValue(a) ?? "").localeCompare(String(sortValue(b) ?? "")) * direction);
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              items,
              pagination: {
                page: 1,
                pageSize: 20,
                total: items.length,
              },
            },
          }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newShade = {
          id: `shade-${Date.now()}`,
          ...body,
          product: mockProducts[0],
          brand: mockBrands[0],
          formatItem: mockFormats[0].items[0],
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newShade }),
        });
      }
    }

    // POST /imports/preview
    if (pathname === "/imports/preview" && method === "POST") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            valid: true,
            rowCount: body.rows.length,
            validCount: body.rows.length,
            rows: body.rows.map((r: unknown, i: number) => ({
              row: i + 1,
              valid: true,
              data: r,
              errors: [],
            })),
          },
        }),
      });
    }

    // POST /imports/commit
    if (pathname === "/imports/commit" && method === "POST") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            imported: body.rows.length,
            items: body.rows.map((r: unknown, index: number) => ({
              id: `imported-${index}`,
              ...r,
            })),
          },
        }),
      });
    }

    // GET /reports, POST /reports
    if (pathname === "/reports") {
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              items: mockReports,
              pagination: {
                page: 1,
                pageSize: 20,
                total: mockReports.length,
              },
            },
          }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newReport = {
          id: `rep-${Date.now()}`,
          ...body,
          status: "pending",
          createdAt: new Date().toISOString(),
          resolvedAt: null,
          attachmentUrls: [],
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newReport }),
        });
      }
    }

    // PATCH /reports/:id
    const reportIdMatch = pathname.match(/^\/reports\/([^/]+)$/);
    if (reportIdMatch && method === "PATCH") {
      const body = route.request().postDataJSON();
      const updated = { ...mockReports[0], ...body };
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: updated }),
      });
    }

    // GET /prototype-requests/:id
    const requestIdMatch = pathname.match(/^\/prototype-requests\/([^/]+)$/);
    if (requestIdMatch && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: mockRequests[0] }),
      });
    }

    // PATCH /prototype-requests/:id/status
    if (pathname.includes("/prototype-requests/") && pathname.endsWith("/status") && method === "PATCH") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: { ...mockRequests[0], status: body.status },
        }),
      });
    }

    // PATCH /prototype-requests/:id/formulation
    if (pathname.includes("/prototype-requests/") && pathname.endsWith("/formulation") && method === "PATCH") {
      const body = route.request().postDataJSON();
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: { ...mockRequests[0], ...body },
        }),
      });
    }

    // GET /prototype-requests, POST /prototype-requests
    if (pathname === "/prototype-requests") {
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            data: {
              items: mockRequests,
              pagination: {
                page: 1,
                pageSize: 20,
                total: mockRequests.length,
              },
            },
          }),
        });
      }
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newReq = {
          id: `req-${Date.now()}`,
          ...body,
          type: "benchmark_matching",
          status: "pending",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          brand: mockBrands[0],
          formatItem: mockFormats[0].items[0],
          shade: null,
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newReq }),
        });
      }
    }

    // POST /mappings, GET /mappings
    if (pathname === "/mappings") {
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const newMapping = {
          id: `map-${Date.now()}`,
          name: body.name,
          productFormatItemId: body.productFormatItemId,
          shadeIds: body.shadeIds,
          viewMode: body.viewMode,
          axisX: body.axisX,
          axisY: body.axisY,
          showPhoto: body.showPhoto,
          hideProductName: body.hideProductName,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ data: newMapping }),
        });
      }
      if (method === "GET") {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ data: [] }),
        });
      }
    }

    // Fallback pass-through
    return route.continue();
  });
}
