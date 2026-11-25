import { expect, test, type Page } from "@playwright/test";
import { createBlock, newProgram, type Block } from "../../shared/model";

declare global {
  interface Window {
    sesameFinishCues: { target: string; spatial: boolean }[];
  }
}

async function observeCompletion(page: Page, blocks: Block[]) {
  await page.addInitScript(() => {
    window.sesameFinishCues = [];
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      if (this.matches(".antenna-signal, .robot-screen b")) {
        window.sesameFinishCues.push({
          target: this.matches(".antenna-signal") ? "signal" : "eyes",
          spatial: Array.isArray(args[0]) &&
            args[0].some((frame) => "transform" in frame),
        });
      }
      return animate.apply(this, args);
    };
  });
  const program = { ...newProgram("A quiet finish"), blocks };
  const saved = await page.request.put(`/api/programs/${program.id}`, { data: program });
  expect(saved.ok()).toBeTruthy();
  await page.goto("/");
  await expect(page.getByLabel("Program name")).toHaveValue(program.name);
}

test("acknowledges a completed run while preserving its pose and face", async ({ page }) => {
  await observeCompletion(page, [
    createBlock("action.rest"),
    { id: crypto.randomUUID(), type: "face.set", params: { emotion: "angry" } },
  ]);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.sesameFinishCues)).toEqual([
    { target: "signal", spatial: true },
    { target: "eyes", spatial: true },
  ]);
  await expect(page.getByLabel(/^Simulator: resting, angry/)).toBeVisible();

  await page.reload();
  await expect(page.getByLabel(/^Simulator: resting, angry/)).toBeVisible();
  expect(await page.evaluate(() => window.sesameFinishCues)).toEqual([]);
});

test("uses a gentle fade for reduced motion and skips stopped runs", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await observeCompletion(page, [createBlock("control.wait")]);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.sesameFinishCues)).toEqual([
    { target: "signal", spatial: false },
  ]);

  await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.getByRole("button", { name: "Stop program", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => window.sesameFinishCues)).toEqual([
    { target: "signal", spatial: false },
  ]);
});
