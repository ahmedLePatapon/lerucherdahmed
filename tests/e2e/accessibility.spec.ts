import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { sitePaths } from "./helpers";

// Audit automatique WCAG 2.1 A/AA : les problèmes graves ou critiques font échouer le test.
for (const path of sitePaths) {
    test(`accessibilité de ${path}`, async ({ page }) => {
        await page.goto(path);
        const { violations } = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
            .analyze();

        const serious = violations
            .filter((violation) => violation.impact === "serious" || violation.impact === "critical")
            .map((violation) => ({
                rule: violation.id,
                description: violation.help,
                elements: violation.nodes.slice(0, 3).map((node) => node.target.join(" ")),
            }));

        expect(serious).toEqual([]);
    });
}
