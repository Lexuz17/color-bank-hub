import { test, expect } from "@playwright/test";
import { setupApiMocks } from "./helpers/mock-api";

test.describe("Color Database Feature", () => {
  test.beforeEach(async ({ page }) => {
    await setupApiMocks(page);
    await page.goto("/color-database");
  });

  test("displays shade catalog and handles search filter", async ({ page }) => {
    // Check toolbar title
    await expect(page.getByText("Color Database").first()).toBeVisible();

    // Verify shade items are rendered
    await expect(page.getByText("Crimson Velvet")).toBeVisible();
    await expect(page.getByRole("img", { name: "Shade #aa6d78" })).toBeVisible();

    // Use search input to filter
    const searchInput = page.getByPlaceholder(/search/i).first();
    await searchInput.fill("Solar");
    await expect(page.getByText("Solar Coral")).toBeVisible();
  });

  test("renders shade attributes in table without detail panel", async ({ page }) => {
    // Verify shade and related columns are directly visible in the table
    await expect(page.getByText("Crimson Velvet")).toBeVisible();
    await expect(page.getByRole("cell", { name: "Color Lab Studio" }).first()).toBeVisible();
    await expect(page.getByRole("img", { name: "Shade #aa6d78" })).toBeVisible();

    // Detail panel header should not be present
    await expect(page.locator(":visible").filter({ hasText: "PRODUCT DETAIL" })).toHaveCount(0);
  });

  test("uses the expected colors for undertone and season labels", async ({ page }) => {
    const badgesFor = (shade: string) => page.getByRole("row").filter({ hasText: shade }).locator('[data-slot="badge"]');
    await expect(badgesFor("Golden Honey").nth(0)).toHaveCSS("background-color", "rgb(255, 240, 216)");
    await expect(badgesFor("Verdant Neutral").nth(0)).toHaveCSS("background-color", "rgb(234, 242, 224)");
    await expect(badgesFor("Crimson Velvet").nth(0)).toHaveCSS("background-color", "rgb(229, 242, 252)");
    await expect(badgesFor("Verdant Neutral").nth(1)).toHaveCSS("background-color", "rgb(255, 240, 216)");
    await expect(badgesFor("Solar Coral").nth(1)).toHaveCSS("background-color", "rgb(239, 232, 255)");
  });

  test("stacks category filters and accepts multiple values within a field", async ({ page }) => {
    await page.getByRole("button", { name: "Open Brand filter" }).click();
    await page.getByRole("checkbox", { name: "Color Lab Studio" }).check();
    await page.getByRole("checkbox", { name: "Aura Cosmetics" }).check();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Open Season filter" }).click();
    await page.getByRole("checkbox", { name: "Summer" }).check();
    await page.getByRole("checkbox", { name: "Autumn" }).check();

    await expect(page.getByText("Solar Coral")).toBeVisible();
    await expect(page.getByText("Golden Honey")).toBeVisible();
    await expect(page.getByText("Crimson Velvet")).not.toBeVisible();
  });

  test("sorts the full result set when a column header is clicked", async ({ page }) => {
    const brandHeader = page.getByRole("button", { name: "Brand", exact: true });
    await brandHeader.click();
    await expect(page.locator("tbody tr").first()).toContainText("Golden Honey");

    await brandHeader.click();
    await expect(page.locator("tbody tr").first()).toContainText("Crimson Velvet");
  });

  test("filters shades by category segment in sidebar and shows breadcrumb title", async ({ page }) => {
    // Both Lips and Face shades are initially visible
    await expect(page.getByText("Crimson Velvet")).toBeVisible();
    await expect(page.getByText("Golden Honey")).toBeVisible();

    // Click Lips category segment (excluding the chevron expand button)
    const lipsButton = page.getByRole("button", { name: /^Lips/i }).first();
    await lipsButton.click();

    // Breadcrumb title updates to 'Lips › All Lips'
    await expect(page.getByText("All Lips")).toBeVisible();

    // Lips shades are visible, Face shades are filtered out
    await expect(page.getByText("Crimson Velvet")).toBeVisible();
    await expect(page.getByText("Golden Honey")).not.toBeVisible();
  });

  test("selects shades with checkboxes and navigates via Map selected", async ({ page }) => {
    // Check first shade checkbox (Crimson Velvet)
    const rowCheckbox = page.getByRole("checkbox", { name: /Select Crimson Velvet/i });
    await expect(rowCheckbox).toBeVisible();
    await rowCheckbox.check();

    // Sidebar footer card appears with count and format name
    await expect(page.getByText(/1 shade selected from/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Clear" })).toBeVisible();
    const mapBtn = page.getByRole("button", { name: "Map selected" });
    await expect(mapBtn).toBeVisible();

    // Click Map selected
    await mapBtn.click();
    await expect(page).toHaveURL(/\/shade-mapping/);
  });

  test("blocks mixed sub-categories that share a base type", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Select Crimson Velvet" }).check();
    await page.getByRole("checkbox", { name: "Select Lip Velvet Sample" }).check();
    await page.getByRole("button", { name: "Map selected" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Cross-format mapping detected" })).toBeVisible();
    await expect(dialog.getByText("Pay attention to base ingredients")).toBeVisible();
    await expect(page.getByRole("button", { name: /generate anyway/i })).toHaveCount(0);
    await expect(page).toHaveURL(/\/color-database/);
  });

  test("blocks cross-parent formats from generating a combined map", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Select Crimson Velvet" }).check();
    await page.getByRole("checkbox", { name: "Select Golden Honey" }).check();
    await page.getByRole("button", { name: "Map selected" }).click();

    await expect(page.getByRole("heading", { name: "Cross-format mapping detected" })).toBeVisible();
    await expect(page.getByRole("button", { name: /generate anyway/i })).toHaveCount(0);
  });

  test("does not allow cross-base mapping for a parent without that policy", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Select Golden Honey" }).check();
    await page.getByRole("checkbox", { name: "Select Powder Foundation Sample" }).check();
    await page.getByRole("button", { name: "Map selected" }).click();

    await expect(page.getByRole("heading", { name: "Cross-format mapping detected" })).toBeVisible();
    await expect(page.getByRole("button", { name: /generate anyway/i })).toHaveCount(0);
  });

  test("allows a cross-base selection within one parent after warning", async ({ page }) => {
    await page.getByRole("checkbox", { name: "Select Powder Blush Sample" }).check();
    await page.getByRole("checkbox", { name: "Select Liquid Blush Sample" }).check();
    await page.getByRole("button", { name: "Map selected" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Cross-format mapping detected" })).toBeVisible();
    await dialog.getByRole("button", { name: /generate anyway/i }).click();
    await expect(page).toHaveURL(/\/shade-mapping/);
  });
});
