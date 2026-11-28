import { test, expect } from "@playwright/test";

test.describe("OpenFOAM Generator E2E Smoke", () => {
  test("serves all public routes and security headers", async ({ page, request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
    expect(res.headers()["content-security-policy"]).toContain("default-src 'self'");

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain("Sitemap:");

    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(await sitemap.text()).toContain("/projects/new");

    for (const path of ["/", "/templates", "/docs", "/settings"]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
    }
  });

  test("completes wizard flow and downloads ZIP", async ({ page }) => {
    await page.goto("/projects/new");
    await expect(page.getByText("GENERATED_STATIC_CHECKS_PASSED")).toBeVisible();

    await page.getByRole("button", { name: "5. Validate & Export ZIP" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download Project ZIP" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.zip$/);
  });
});
