import { test, expect } from "@playwright/test";

const courseRoutes = [
  "/",
  "/curriculum",
  "/projects",
  "/generator",
  "/tools",
  "/handbook",
  "/calculators",
  "/references",
];

const studioRoutes = ["/studio", "/studio/new", "/templates", "/docs", "/settings"];

test.describe("merged site — routes and headers", () => {
  test("serves every section with security headers", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();

    expect((await request.get("/robots.txt")).status()).toBe(200);
    expect(await (await request.get("/sitemap.xml")).text()).toContain("/generator");

    for (const path of [...courseRoutes, ...studioRoutes]) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
  });

  test("unknown project and module ids are real 404s, not soft 404s", async ({ request }) => {
    expect((await request.get("/projects/not-a-project")).status()).toBe(404);
    expect((await request.get("/curriculum/not-a-module")).status()).toBe(404);
  });

  test("every course page renders the shell and exactly one h1", async ({ page }) => {
    for (const path of courseRoutes) {
      await page.goto(path);
      await expect(page.locator("h1"), path).toHaveCount(1);
      await expect(page.getByRole("navigation", { name: "Course" })).toBeVisible();
    }
  });

  test("navigation moves between sections without a full reload", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("navigation", { name: "Course" })).toBeVisible();
    await page.evaluate(() => {
      (window as unknown as { __noReload: boolean }).__noReload = true;
    });

    await page.getByRole("navigation", { name: "Course" }).getByRole("link", { name: /Case generator/ }).click();
    await expect(page).toHaveURL(/\/generator\/?$/);
    await expect(page.locator("h1")).toContainText(/validated/i);
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
  });

  test("mobile navigation opens and closes", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/curriculum");
    await page.getByRole("button", { name: /menu/i }).click();
    await expect(page.locator("#mobile-nav")).toBeVisible();
    await page.getByRole("button", { name: /close/i }).click();
    await expect(page.locator("#mobile-nav")).toHaveCount(0);
  });
});

test.describe("case generator — the working tool", () => {
  test("validates as you type and blocks impossible physics", async ({ page }) => {
    await page.goto("/generator");
    const exportButton = page.getByRole("button", { name: /Download case/i });
    await expect(exportButton).toBeEnabled();

    const viscosity = page.getByLabel(/Kinematic viscosity/i).first();
    await viscosity.fill("0");
    await viscosity.blur();

    await expect(exportButton).toBeDisabled();
    await expect(page.getByText(/blocking/i).first()).toBeVisible();
  });

  test("downloads a case ZIP", async ({ page }) => {
    await page.goto("/generator");
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download case/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^[a-z0-9-]+\.zip$/);
  });

  test("switching geometry updates the patches and the preview", async ({ page }) => {
    await page.goto("/generator");
    await page.getByRole("button", { name: /Cylinder wake/i }).click();
    await expect(page.getByText(/20 D × 10 D box/i)).toBeVisible();
    await expect(page.getByText(/system\/blockMeshDict/).first()).toBeVisible();
  });

  test("API rejects a hostile payload and answers 405 to GET", async ({ request }) => {
    const get = await request.get("/api/generate");
    expect(get.status()).toBe(405);
    expect(get.headers()["allow"]).toContain("POST");

    const polluted = JSON.stringify({ profile: "esi-2312" }).replace(/}$/, ',"__proto__":{"x":1}}');
    const bad = await request.post("/api/generate", {
      headers: { "content-type": "application/json" },
      data: polluted,
    });
    expect(bad.status()).toBe(400);

    const wrongType = await request.post("/api/generate", {
      headers: { "content-type": "text/plain" },
      data: "{}",
    });
    expect(wrongType.status()).toBe(415);
  });
});

test.describe("course content", () => {
  test("project lab lists every project and opens one", async ({ page }) => {
    await page.goto("/projects");
    const cards = page.locator('main a[href^="/projects/"]');
    await expect(cards).toHaveCount(11);

    await cards.first().click();
    await expect(page.locator("h1")).toBeVisible();
    // the six tabs are client state, not routes
    await expect(page.getByRole("tab")).toHaveCount(6);
    await page.getByRole("tab", { name: /Case files/i }).click();
    await expect(page.getByRole("tab", { name: /Case files/i })).toHaveAttribute("aria-selected", "true");
  });

  test("calculators recompute without producing NaN", async ({ page }) => {
    await page.goto("/calculators");
    const velocity = page.getByLabel(/Velocity U/i).first();
    await velocity.fill("7");
    await expect(page.locator("body")).not.toContainText("NaN");
  });

  test("a curriculum module renders its equations", async ({ page }) => {
    await page.goto("/curriculum/m1-governing-equations");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator(".katex").first()).toBeVisible();
  });

  test("studio wizard reaches the export step and downloads a project ZIP", async ({ page }) => {
    await page.goto("/studio/new");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/Project Identity/i);

    await page.getByRole("button", { name: /5\. Validate & Export ZIP/i }).click();
    await expect(page.getByRole("heading", { name: /File Preview & ZIP Package/i })).toBeVisible();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download Project ZIP/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.zip$/);
  });
});
