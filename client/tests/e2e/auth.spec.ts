import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test.beforeEach(async ({ context }) => {
    await context.clearCookies();
    await context.addInitScript(() => {
      window.localStorage.clear();
    });
  });

  test("redirects unauthenticated users to login", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByRole("heading", { name: /webguard ai/i }),
    ).toBeVisible();
  });

  test("shows validation errors on empty login", async ({ page }) => {
    await page.goto("/login");

    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page.getByText(/email is required/i)).toBeVisible();
    await expect(page.getByText(/password is required/i)).toBeVisible();
  });

  test("rejects invalid email format", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel("Email").fill("not-an-email");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(
      page.getByText(/enter a valid email/i),
    ).toBeVisible();
  });

  test("successfully logs in and lands on dashboard", async ({ page }) => {
    await page.goto("/login");

    await page.getByLabel("Email").fill("demo@webguard.ai");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();

    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { name: /security dashboard/i }),
    ).toBeVisible();
  });

  test("navigates between login and register pages", async ({ page }) => {
    await page.goto("/login");

    await page.getByRole("link", { name: /create one/i }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(
      page.getByRole("heading", { name: /create your account/i }),
    ).toBeVisible();

    await page.getByRole("link", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("validates register form fields", async ({ page }) => {
    await page.goto("/register");

    await page.getByRole("button", { name: /create account/i }).click();

    await expect(page.getByText(/name must be at least 2/i)).toBeVisible();
    await expect(page.getByText(/email is required/i)).toBeVisible();
    await expect(page.getByText(/password must be at least 8/i)).toBeVisible();
  });

  test("requires accepting terms on register", async ({ page }) => {
    await page.goto("/register");

    await page.getByLabel("Full name").fill("Test User");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password", { exact: true }).fill("Password123");
    await page.getByLabel("Confirm password").fill("Password123");

    await page.getByRole("button", { name: /create account/i }).click();

    await expect(
      page.getByText(/you must accept the terms/i),
    ).toBeVisible();
  });

  test("registers successfully and lands on dashboard", async ({ page }) => {
    await page.goto("/register");

    await page.getByLabel("Full name").fill("Test User");
    await page.getByLabel("Email").fill("test@example.com");
    await page.getByLabel("Password", { exact: true }).fill("Password123");
    await page.getByLabel("Confirm password").fill("Password123");
    await page
      .getByLabel(/i agree to the terms of service/i)
      .check();

    await page.getByRole("button", { name: /create account/i }).click();

    await expect(page).toHaveURL("/");
  });

  test("logs out and redirects to login", async ({ page }) => {
    // Log in first
    await page.goto("/login");
    await page.getByLabel("Email").fill("demo@webguard.ai");
    await page.getByLabel("Password").fill("Password123");
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL("/");

    // Open user menu
    await page.getByRole("button", { name: /user menu/i }).click();
    await page.getByRole("menuitem", { name: /log out/i }).click();

    await expect(page).toHaveURL(/\/login$/);
  });
});