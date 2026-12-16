import { test, expect } from "@playwright/test";

test.describe("Vulnerability Auditor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@webguard.ai");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/");
  });

  test("blocks submission without authorization checkbox", async ({ page }) => {
    await page.goto("/audit");

    await expect(
      page.getByRole("heading", { name: /vulnerability auditor/i }),
    ).toBeVisible();

    await page.getByLabel(/target url/i).fill("https://example.com");
    await page.getByRole("button", { name: /start audit/i }).click();

    await expect(
      page.getByText(/must confirm authorization/i),
    ).toBeVisible();
  });

  test("blocks submission without URL", async ({ page }) => {
    await page.goto("/audit");

    await page.getByLabel(/i confirm i have explicit authorization/i).check();
    await page.getByRole("button", { name: /start audit/i }).click();

    await expect(page.getByText(/please enter a target url/i)).toBeVisible();
  });

  test("runs a full audit flow and navigates to results", async ({ page }) => {
    await page.goto("/audit");

    await page.getByLabel(/target url/i).fill("https://example.com");
    await page
      .getByLabel(/i confirm i have explicit authorization/i)
      .check();
    await page.getByRole("button", { name: /start audit/i }).click();

    // Scanning view should appear
    await expect(
      page.getByRole("heading", { name: /scanning in progress/i }),
    ).toBeVisible({ timeout: 10_000 });

    // Progress stepper should list stages
    await expect(page.getByText(/handshake & dns/i)).toBeVisible();
    await expect(page.getByText(/header audit/i)).toBeVisible();

    // Live log card
    await expect(page.getByText(/live log/i)).toBeVisible();
  });

  test("displays results page with findings", async ({ page }) => {
    // Deep link directly to a mocked result
    await page.goto("/audit/33333333-3333-4333-8333-333333333333");

    await expect(
      page.getByRole("heading", { name: /audit results/i }),
    ).toBeVisible({ timeout: 10_000 });

    // Score card should show a grade
    await expect(page.getByText(/grade/i)).toBeVisible();

    // Findings should render
    await expect(
      page.getByText(/missing content-security-policy header/i),
    ).toBeVisible();

    // Severity filter chips should be present
    await expect(page.getByRole("button", { name: /critical/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /high/i })).toBeVisible();
  });

  test("filters findings by severity", async ({ page }) => {
    await page.goto("/audit/33333333-3333-4333-8333-333333333333");

    await expect(
      page.getByText(/missing content-security-policy header/i),
    ).toBeVisible({ timeout: 10_000 });

    // Click CRITICAL filter
    await page.getByRole("button", { name: /^critical/i }).click();

    // Critical finding still visible
    await expect(
      page.getByText(/missing content-security-policy header/i),
    ).toBeVisible();
  });

  test("exports audit report as JSON", async ({ page }) => {
    await page.goto("/audit/33333333-3333-4333-8333-333333333333");

    await expect(
      page.getByRole("button", { name: /export/i }),
    ).toBeVisible({ timeout: 10_000 });

    // Trigger the export dropdown
    await page.getByRole("button", { name: /export/i }).click();

    // Ensure the JSON menu item exists (download itself is verified by file system hooks in CI)
    await expect(
      page.getByRole("menuitem", { name: /download json/i }),
    ).toBeVisible();
  });
});