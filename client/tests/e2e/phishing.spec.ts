import { test, expect } from "@playwright/test";

test.describe("Phishing Inspector", () => {
  test.beforeEach(async ({ page }) => {
    // Log in via mocked API
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@webguard.ai");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/");
  });

  test("classifies a suspicious URL as phishing", async ({ page }) => {
    await page.goto("/phishing");

    await expect(
      page.getByRole("heading", { name: /phishing inspector/i }),
    ).toBeVisible();

    const input = page.getByLabel(/url to analyze/i);
    await input.fill("https://shady-login.tk/verify");

    await page.getByRole("button", { name: /analyze/i }).click();

    // Verdict banner should show PHISHING
    await expect(
      page.getByRole("alert").filter({ hasText: /phishing/i }),
    ).toBeVisible({ timeout: 10_000 });

    // Risk score should be high
    await expect(page.getByText(/risk score/i)).toBeVisible();

    // Feature grid should be visible
    await expect(page.getByText(/domain age/i)).toBeVisible();
    await expect(page.getByText(/ssl certificate/i)).toBeVisible();

    // Heuristic flags should render
    await expect(page.getByText(/recently registered domain/i)).toBeVisible();
  });

  test("classifies a legitimate URL as safe", async ({ page }) => {
    await page.goto("/phishing");

    const input = page.getByLabel(/url to analyze/i);
    await input.fill("https://github.com");

    await page.getByRole("button", { name: /analyze/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /legitimate/i }),
    ).toBeVisible({ timeout: 10_000 });
  });

  test("shows validation error for invalid URL", async ({ page }) => {
    await page.goto("/phishing");

    const input = page.getByLabel(/url to analyze/i);
    await input.fill("not a valid url at all !!!");

    await page.getByRole("button", { name: /analyze/i }).click();

    await expect(page.getByText(/enter a valid/i)).toBeVisible();
  });

  test("clears the analysis when clear button is clicked", async ({
    page,
  }) => {
    await page.goto("/phishing");

    await page.getByLabel(/url to analyze/i).fill("https://shady-login.tk");
    await page.getByRole("button", { name: /analyze/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /phishing/i }),
    ).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /^clear$/i }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: /phishing/i }),
    ).not.toBeVisible();
  });
});