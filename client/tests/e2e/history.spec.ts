import { test, expect } from "@playwright/test";

test.describe("Scan History", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@webguard.ai");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/");

    await page.goto("/history");
    await expect(
      page.getByRole("heading", { name: /scan history/i }),
    ).toBeVisible();
  });

  test("renders scan list with rows", async ({ page }) => {
    await expect(page.getByText("example.com").first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText("shady-login.tk").first()).toBeVisible();
  });

  test("searches by URL", async ({ page }) => {
    const search = page.getByPlaceholder(/search by url or domain/i);
    await search.fill("shady");

    await expect(page.getByText("shady-login.tk").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("filters by scan type", async ({ page }) => {
    // Open the type filter dropdown
    await page.getByRole("combobox").first().click();
    await page.getByRole("option", { name: /^phishing$/i }).click();

    await expect(page.getByText("shady-login.tk").first()).toBeVisible({
      timeout: 10_000,
    });
  });

  test("opens scan detail drawer on row click", async ({ page }) => {
    const firstRow = page.getByRole("row").nth(1);
    await firstRow.click();

    await expect(
      page.getByRole("heading", { name: /scan details/i }),
    ).toBeVisible({ timeout: 10_000 });

    // Target URL should appear inside the drawer
    await expect(page.getByText(/target url/i)).toBeVisible();
  });

  test("resets filters when clear is clicked", async ({ page }) => {
    const search = page.getByPlaceholder(/search by url or domain/i);
    await search.fill("shady");

    await expect(page.getByRole("button", { name: /clear/i })).toBeVisible();
    await page.getByRole("button", { name: /clear/i }).click();

    await expect(search).toHaveValue("");
  });

  test("shows export CSV button", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: /export csv/i }),
    ).toBeVisible();
  });
});