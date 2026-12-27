import { expect, test } from "@playwright/test";

test("les pages, l'administration comprise, refusent d'être affichées dans un autre site", async ({ page }) => {
    for (const path of ["/", "/commander", "/admin/connexion"]) {
        const headers = (await page.request.get(path)).headers();
        expect(headers["content-security-policy"], path).toContain("frame-ancestors 'none'");
        expect(headers["x-frame-options"], path).toBe("DENY");
        expect(headers["x-content-type-options"], path).toBe("nosniff");
        expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    }
});

test("la carte Google Maps reste autorisée après accord", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
        if (message.text().includes("Content Security Policy")) violations.push(message.text());
    });
    await page.route("https://www.google.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<p>Carte</p>" }));
    await page.goto("/contact");
    await page.getByRole("button", { name: "Afficher la carte" }).click();
    await expect(page.frameLocator("iframe").getByText("Carte")).toBeVisible();
    expect(violations).toEqual([]);
});
