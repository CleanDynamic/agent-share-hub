// The build page's post hides whole and comes back with the List's own fold motion, on the example build, at 1440, 768, 390 and 360
// in both themes.
//
// The frames are held, not caught: a press's animations are paused as it lands and set to 0, 50, 100, 150 and 200ms in turn, so what is
// measured and pictured is that moment on any machine. The pictures are attached to the test, not committed. Quick presses, the
// layout shifts and the scroll run in real time.
import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { installFakeDb } from "../a11y/fakeDb";
import { signIn } from "../pagestate/network";
import { servePictures } from "./storage";
import { AMARA, COMMENTS, PRIYA, TOM, buildSessions, media, nodeTypes, nodes, posted } from "./build";

const SIZES = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
] as const;
const THEMES = ["light", "dark"] as const;
const FRAMES = [0, 50, 100, 150, 200] as const;
const FOLD = 200;
const RISE = 24;

type Size = { width: number; height: number };

async function open(browser: Browser, size: Size, { theme = "dark", reduced = false }: { theme?: (typeof THEMES)[number]; reduced?: boolean } = {}) {
  const phone = size.width < 768;
  const ctx = await browser.newContext({ viewport: size, colorScheme: theme, isMobile: phone, hasTouch: phone, deviceScaleFactor: 1, reducedMotion: reduced ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  await page.addInitScript((choice) => window.localStorage.setItem("bg-theme", choice), theme === "dark" ? "dusk" : "noon");
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message.slice(0, 200)));
  const pictures: string[] = [];
  page.on("request", (request) => /\.(jpg|jpeg|png)(\?|$)/.test(request.url()) && pictures.push(request.url()));
  await installFakeDb(page, { node_types: nodeTypes, profiles: [AMARA, PRIYA, TOM], builds: [posted], build_nodes: nodes, build_sessions: buildSessions, build_media: media, build_comments: COMMENTS });
  await servePictures(page);
  await signIn(page);
  await page.goto(`/b2/${posted.slug}`, { waitUntil: "load" });
  await page.getByTestId("expand-all").waitFor({ timeout: 45_000 });
  // At rest: the first picture has come, and the page has stopped growing under the ones that follow it.
  await page.waitForFunction(() => document.querySelector<HTMLImageElement>('[data-testid="build-thread"] img')?.complete, undefined, { timeout: 45_000 });
  await page.waitForFunction(async () => {
    const tall = document.documentElement.scrollHeight;
    await new Promise((done) => setTimeout(done, 400));
    return document.documentElement.scrollHeight === tall;
  });
  return { page, errors, pictures, close: () => ctx.close() };
}

/** Where things are drawn now, and where the layout has the build. */
const read = (page: Page) =>
  page.evaluate(() => {
    const drawn = (selector: string) => {
      const box = document.querySelector(selector)?.getBoundingClientRect();
      return box && box.width > 0 ? { x: box.left, y: box.top } : null;
    };
    const id = (name: string) => `[data-testid="${name}"]`;
    const group = document.querySelector<HTMLElement>(id("build-thread"))!;
    // Show post, or the copy of it on its way out: where it is in the build's head, and how far it has faded.
    const chip = document.querySelector<HTMLElement>(`${id("show-post")}, [data-show-post-copy]`);
    const [at, head] = [chip, document.querySelector(id("steps-meta"))].map((element) => element?.getBoundingClientRect());
    let layout = 0;
    for (let at = document.querySelector<HTMLElement>(id("build-steps-panel")); at; at = at.offsetParent as HTMLElement | null) layout += at.offsetTop;
    return {
      group: drawn(id("build-thread")),
      opacity: Number(getComputedStyle(group).opacity),
      inert: group.inert,
      title: drawn("h1"),
      build: drawn(id("steps-meta")),
      show: drawn(id("show-post")),
      chip: chip && at && head ? { x: at.left - head.left, y: at.top - head.top, opacity: Number(getComputedStyle(chip).opacity), copy: chip.hasAttribute("data-show-post-copy") } : null,
      expand: drawn(id("expand-all")),
      list: drawn(id("cost-strip")),
      layout,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      scroll: window.scrollY,
      focus: (document.activeElement as HTMLElement | null)?.dataset.testid ?? null,
      running: document.getAnimations().filter((animation) => String(animation.id).startsWith("bm:")).length,
    };
  });

/** Presses a button and holds everything it sets going at its first frame. Whatever is held from the press before runs again as this one lands. */
const pressAndHold = (page: Page, testId: string) =>
  page.evaluate(async (id) => {
    for (const animation of (window as unknown as { held?: Animation[] }).held ?? []) if (animation.playState === "paused") animation.play();
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!.click();
    await Promise.resolve();
    const held = document.getAnimations().filter((animation) => String(animation.id).startsWith("bm:"));
    for (const animation of held) {
      animation.pause();
      animation.currentTime = 0;
    }
    (window as unknown as { held: Animation[] }).held = held;
  }, testId);
/** The held frame at `ms`; the last is a hair short of the end, where nothing has been let go yet. */
const holdAt = (page: Page, ms: number) =>
  page.evaluate((time) => {
    for (const animation of (window as unknown as { held: Animation[] }).held) animation.currentTime = time;
  }, Math.min(ms, FOLD - 0.01));
const letGo = async (page: Page) => {
  await page.evaluate(() => {
    for (const animation of (window as unknown as { held: Animation[] }).held) animation.play();
  });
  await expect.poll(async () => (await read(page)).running).toBe(0);
};

/** Open, and as the page was before anyone pressed: nothing offset, see-through or held. */
async function expectOpen(page: Page, rest: Awaited<ReturnType<typeof read>>) {
  await expect.poll(async () => (await read(page)).running).toBe(0);
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("show-post")).toHaveCount(0);
  const now = await read(page);
  expect(now.opacity).toBe(1);
  expect(now.inert).toBe(false);
  for (const key of ["group", "title", "build", "expand", "list"] as const) {
    expect(Math.abs(now[key]!.x - rest[key]!.x), key).toBeLessThan(1);
    expect(Math.abs(now[key]!.y + now.scroll - rest[key]!.y - rest.scroll), key).toBeLessThan(1);
  }
  const left = await page.evaluate(() => {
    const place = document.querySelector<HTMLElement>('[data-testid="post-place"]')!;
    const panel = document.querySelector<HTMLElement>('[data-testid="build-steps-panel"]')!;
    return { copies: document.querySelectorAll("[data-show-post-copy]").length, transforms: [place, place.firstElementChild!, panel].map((element) => getComputedStyle(element).transform), again: document.querySelectorAll('[data-testid="post-press-again"]').length, anchor: document.documentElement.style.overflowAnchor };
  });
  expect(left).toEqual({ copies: 0, transforms: ["none", "none", "none"], again: 0, anchor: "" });
}

for (const size of SIZES) {
  for (const theme of THEMES) {
    test(`frames ${size.width} ${theme}`, async ({ browser }, info: TestInfo) => {
      test.setTimeout(120_000);
      const { page, errors, close } = await open(browser, size, { theme });
      const shoot = async (name: string) => info.attach(name, { body: await page.screenshot(), contentType: "image/png" });
      const rest = await read(page);

      const film = async (testId: string, name: string) => {
        await pressAndHold(page, testId);
        const frames: Awaited<ReturnType<typeof read>>[] = [];
        for (const ms of FRAMES) {
          await holdAt(page, ms);
          frames.push(await read(page));
          await shoot(`${name}-${String(ms).padStart(3, "0")}`);
        }
        for (const frame of frames) {
          // The layout changed once, with the press: only transforms and opacity differ from frame to frame.
          expect(frame.layout).toBe(frames[0].layout);
          expect(frame.sideways).toBe(0);
          expect(frame.scroll).toBe(rest.scroll);
          expect(frame.title).toEqual(rest.title);
        }
        return frames;
      };

      const hiding = await film("post-group-head", "hide");
      const [first] = hiding;
      const last = hiding[hiding.length - 1];
      // The group starts where it stood, rises 24 and fades, as one piece, and is out of reach from the first frame.
      expect(first.group!.y).toBeCloseTo(rest.group!.y, 0);
      expect(first.opacity).toBe(1);
      expect(last.group!.y).toBeCloseTo(rest.group!.y - RISE, 0);
      expect(last.opacity).toBeLessThan(0.01);
      for (const frame of hiding) expect(frame.inert).toBe(true);
      expect(first.focus).toBe("show-post");
      // The build comes up into the group's place from one window away at most; nothing in its head jumps to make room.
      await letGo(page);
      const hidden = await read(page);
      expect(hidden.group).toBeNull();
      expect(first.build!.y - hidden.build!.y).toBeLessThanOrEqual(size.height);
      expect(last.build!.y).toBeCloseTo(hidden.build!.y, 0);
      expect(first.expand!.x - first.build!.x).toBeCloseTo(rest.expand!.x - rest.build!.x, 0);
      expect(first.expand!.y - first.build!.y).toBeCloseTo(rest.expand!.y - rest.build!.y, 0);
      expect(first.list!.y - first.build!.y).toBeCloseTo(rest.list!.y - rest.build!.y, 0);
      expect(last.expand!.x).toBeCloseTo(hidden.expand!.x, 0);
      expect(last.expand!.y).toBeCloseTo(hidden.expand!.y, 0);
      for (let at = 1; at < hiding.length; at += 1) {
        expect(hiding[at].build!.y).toBeLessThan(hiding[at - 1].build!.y);
        expect(hiding[at].opacity).toBeLessThan(hiding[at - 1].opacity);
      }
      // The title and the build are what is left, no further apart than any two parts of the page.
      expect(hidden.build!.y).toBeLessThan(rest.group!.y + 16);
      // Show post stands before Expand all, on its line.
      expect(hidden.show!.x).toBeLessThan(hidden.expand!.x);
      expect(hidden.show!.y).toBeCloseTo(hidden.expand!.y, 0);

      const showing = await film("show-post", "show");
      // Show post fades out where it stood, as it faded in: what is left of it is a copy, out of reach, and it is gone at 200.
      expect(hidden.chip).toMatchObject({ opacity: 1, copy: false });
      showing.forEach(({ chip, show }, at) => {
        expect(show).toBeNull();
        expect(chip!.copy).toBe(true);
        expect(chip!.x).toBeCloseTo(hidden.chip!.x, 0);
        expect(chip!.y).toBeCloseTo(hidden.chip!.y, 0);
        expect(chip!.opacity, `${FRAMES[at]}ms`).toBeCloseTo(1 - hiding[at].chip!.opacity, 2);
      });
      const [whole, , part, , none] = showing.map(({ chip }) => chip!.opacity);
      expect(whole).toBe(1);
      expect(part).toBeGreaterThan(0);
      expect(part).toBeLessThan(1);
      expect(none).toBeLessThan(0.01);
      const start = showing[0];
      const end = showing[showing.length - 1];
      // The build starts from where it was; the group comes in from 24 above its place, in one piece.
      expect(start.build!.y).toBeCloseTo(hidden.build!.y, 0);
      expect(start.expand!.x).toBeCloseTo(hidden.expand!.x, 0);
      expect(start.expand!.y).toBeCloseTo(hidden.expand!.y, 0);
      expect(start.opacity).toBe(0);
      expect(start.group!.y).toBeCloseTo(rest.group!.y - RISE, 0);
      expect(end.group!.y).toBeCloseTo(rest.group!.y, 0);
      expect(end.opacity).toBeGreaterThan(0.99);
      expect(start.focus).toBe("post-group-head");
      for (let at = 1; at < showing.length; at += 1) expect(showing[at].build!.y).toBeGreaterThan(showing[at - 1].build!.y);
      await letGo(page);
      await expectOpen(page, rest);
      expect(errors).toEqual([]);
      await close();
    });
  }
}

for (const size of SIZES) {
  test(`pressing again ${size.width}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, errors, close } = await open(browser, size);
    const rest = await read(page);

    // Halfway through each way, a press starts from exactly where things are drawn.
    await pressAndHold(page, "post-group-head");
    await holdAt(page, 100);
    const halfHidden = await read(page);
    await pressAndHold(page, "show-post");
    const back = await read(page);
    expect(back.build!.y).toBeCloseTo(halfHidden.build!.y, 0);
    expect(back.expand!.x).toBeCloseTo(halfHidden.expand!.x, 0);
    expect(back.expand!.y).toBeCloseTo(halfHidden.expand!.y, 0);
    expect(back.group!.y).toBeCloseTo(halfHidden.group!.y, 0);
    expect(back.opacity).toBeCloseTo(halfHidden.opacity, 2);
    // Show post turns round too, from as much of it as was drawn.
    expect(halfHidden.chip!.opacity).toBeGreaterThan(0);
    expect(halfHidden.chip!.opacity).toBeLessThan(1);
    expect(back.chip).toMatchObject({ copy: true, opacity: expect.closeTo(halfHidden.chip!.opacity, 2) });
    await holdAt(page, 100);
    const halfShown = await read(page);
    await pressAndHold(page, "post-group-head");
    const away = await read(page);
    expect(away.build!.y).toBeCloseTo(halfShown.build!.y, 0);
    expect(away.group!.y).toBeCloseTo(halfShown.group!.y, 0);
    expect(away.opacity).toBeCloseTo(halfShown.opacity, 2);
    expect(halfShown.chip!.opacity).toBeGreaterThan(0);
    expect(away.chip).toMatchObject({ copy: false, opacity: expect.closeTo(halfShown.chip!.opacity, 2) });
    await letGo(page);
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await page.getByTestId("show-post").click();
    await expectOpen(page, rest);

    // Two quick presses end open: on the same spot with the pointer, and with the keyboard, focus going with them.
    const head = await page.getByTestId("post-group-head").boundingBox();
    for (const x of [head!.x + 30, head!.x + head!.width - 20]) {
      await page.mouse.dblclick(x, head!.y + head!.height / 2, { delay: 10 });
      await expectOpen(page, rest);
    }
    await page.getByTestId("post-group-head").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await expectOpen(page, rest);
    await expect(page.getByTestId("post-group-head")).toBeFocused();
    expect(errors).toEqual([]);
    await close();
  });
}

for (const theme of THEMES) {
  test(`Show post on its way out covers nothing ${theme}`, async ({ browser }, info) => {
    // Tall enough for the build's head to stay in the window all the way down. At 360 Show post's row closes, and the line under it
    // slides up over the place it stood in.
    const { page, close } = await open(browser, { width: 360, height: 3600 }, { theme });
    await page.getByTestId("post-group-head").click();
    await expect.poll(async () => (await read(page)).running).toBe(0);
    await pressAndHold(page, "show-post");
    let met = 0;
    for (let ms = 0; ms < FOLD; ms += 20) {
      await holdAt(page, ms);
      const meet = await page.evaluate(() => {
        const copy = document.querySelector<HTMLElement>("[data-show-post-copy]")!.getBoundingClientRect();
        const line = document.querySelector<HTMLElement>('[data-testid="cost-strip"]')!;
        const words = document.createRange();
        words.selectNodeContents(line);
        const text = words.getBoundingClientRect();
        const box = { x: Math.max(copy.left, text.left), y: Math.max(copy.top, text.top), right: Math.min(copy.right, text.right), bottom: Math.min(copy.bottom, text.bottom) };
        return { x: box.x, y: box.y, width: box.right - box.x, height: box.bottom - box.y };
      });
      if (meet.width < 1 || meet.height < 1) continue;
      await info.attach(`over-${ms}`, { body: await page.screenshot({ clip: { x: 0, y: meet.y - 60, width: 360, height: 120 } }), contentType: "image/png" });
      // The worst case of a copy that covers: wholly there, and red, with the post out of the way. Every pixel that is the line's own
      // ink without the copy is still the line's ink with it.
      const shot = async (shown: boolean) => {
        await page.evaluate((visible) => {
          document.querySelector<HTMLElement>('[data-testid="post-place"]')!.style.clipPath = "inset(100%)";
          const copy = document.querySelector<HTMLElement>("[data-show-post-copy]")!;
          copy.style.visibility = visible ? "visible" : "hidden";
          for (const [name, value] of [["background", "rgb(255, 0, 0)"], ["color", "rgb(255, 0, 0)"], ["opacity", "1"]]) copy.style.setProperty(name, value, "important");
        }, shown);
        return (await page.screenshot({ clip: meet })).toString("base64");
      };
      const [without, over] = [await shot(false), await shot(true)];
      const { ink, kept, red } = await page.evaluate(
        async (shots) => {
          const [alone, covered] = await Promise.all(
            shots.map(async (png) => {
              const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
              const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
              context.drawImage(image, 0, 0);
              return context.getImageData(0, 0, image.width, image.height).data;
            }),
          );
          const words = document.querySelector<HTMLElement>('[data-testid="cost-strip"] span')!;
          const colour = getComputedStyle(words).color.match(/\d+/g)!.map(Number);
          const off = (data: Uint8ClampedArray, at: number, from: readonly number[]) => from.reduce((sum, channel, n) => sum + Math.abs(data[at + n] - channel), 0);
          const found = { ink: 0, kept: 0, red: 0 };
          for (let at = 0; at < alone.length; at += 4) {
            if (off(covered, at, [255, 0, 0]) < 6) found.red += 1;
            if (off(alone, at, colour) > 6) continue;
            found.ink += 1;
            if (off(covered, at, colour) < 40) found.kept += 1;
          }
          return found;
        },
        [without, over],
      );
      await page.evaluate(() => {
        document.querySelector<HTMLElement>('[data-testid="post-place"]')!.style.clipPath = "";
        const copy = document.querySelector<HTMLElement>("[data-show-post-copy]")!;
        for (const name of ["visibility", "background", "color", "opacity"]) copy.style.removeProperty(name);
      });
      if (ink === 0) continue;
      met += 1;
      expect(red, "the copy is there").toBeGreaterThan(0);
      expect(kept, `${ms}ms`).toBe(ink);
    }
    // They do meet: with nothing met there would be nothing checked.
    expect(met).toBeGreaterThan(1);
    await close();
  });
}

test("the layout moves once for each press", async ({ browser }) => {
  const { page, close } = await open(browser, SIZES[0]);
  await page.evaluate(() => {
    const shifts: number[] = [];
    (window as unknown as { shifts: number[] }).shifts = shifts;
    new PerformanceObserver((list) => shifts.push(...list.getEntries().map((entry) => entry.startTime))).observe({ type: "layout-shift", buffered: false });
  });
  for (const button of ["post-group-head", "show-post"]) {
    await page.evaluate(() => void ((window as unknown as { shifts: number[] }).shifts.length = 0));
    await page.getByTestId(button).click();
    await page.waitForTimeout(600);
    expect(await page.evaluate(() => (window as unknown as { shifts: number[] }).shifts.length), button).toBeLessThanOrEqual(1);
  }
  await close();
});

for (const size of [SIZES[0], SIZES[2]]) {
  test(`the scroll ${size.width}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { page, close } = await open(browser, size);
    const bar = size.width < 768 ? 44 : 56;

    // Hiding never scrolls the page. The site's own bar gets shorter once the page has scrolled, which moves it: that comes first.
    await page.evaluate(() => window.scrollTo({ top: 200, behavior: "instant" }));
    await page.waitForTimeout(600);
    const { scroll } = await read(page);
    expect(scroll).toBeGreaterThan(100);
    await page.getByTestId("post-group-head").click();
    await expect.poll(async () => (await read(page)).running).toBe(0);
    expect((await read(page)).scroll).toBe(scroll);

    // The build's head just under the bar: the post's header would land behind it, and comes to the top of the view instead.
    const show = await page.getByTestId("show-post").boundingBox();
    await page.evaluate((by) => window.scrollBy({ top: by, behavior: "instant" }), show!.y - bar - 1);
    await page.waitForTimeout(100);
    const before = await read(page);
    await pressAndHold(page, "show-post");
    const first = await read(page);
    expect(first.build!.y).toBeCloseTo(before.build!.y, 0);
    await letGo(page);
    const header = await page.getByTestId("post-group-head").boundingBox();
    expect(header!.y).toBeGreaterThanOrEqual(bar);
    expect(header!.y).toBeLessThan(bar + 32);
    const settled = await read(page);
    await page.waitForTimeout(300);
    expect((await read(page)).scroll).toBe(settled.scroll);
    await close();
  });
}

for (const size of [SIZES[0], SIZES[2]]) {
  test(`the pictures ${size.width}`, async ({ browser }) => {
    const { page, pictures, close } = await open(browser, size);
    // Every picture of the post has been in the window, so every one has been asked for.
    const srcs = await page.evaluate(async () => {
      const own = () => [...document.querySelectorAll<HTMLImageElement>('[data-testid="build-thread"] img')];
      for (const img of own()) {
        img.scrollIntoView({ block: "center", behavior: "instant" });
        await new Promise((done) => setTimeout(done, 200));
      }
      window.scrollTo({ top: 0, behavior: "instant" });
      await Promise.all(own().map((img) => img.decode()));
      (window as unknown as { shown: Element[] }).shown = own();
      return own().map((img) => img.currentSrc);
    });
    expect(srcs.length).toBeGreaterThan(1);
    pictures.length = 0;
    await page.getByTestId("post-group-head").click();
    await expect(page.getByTestId("build-thread")).toBeHidden();
    await page.getByTestId("show-post").click();
    // From the first frame they are the same elements, drawn already, at the size they had.
    expect(await page.evaluate(() => (window as unknown as { shown: HTMLImageElement[] }).shown.every((img) => img.isConnected && img.complete && img.getBoundingClientRect().height > 0))).toBe(true);
    await expect.poll(async () => (await read(page)).running).toBe(0);
    await page.waitForTimeout(300);
    expect(pictures.filter((url) => srcs.includes(url))).toEqual([]);
    await close();
  });
}

test("a panel whose foot is in view closes and opens with what is on it", async ({ browser }) => {
  const { page, close } = await open(browser, { width: 1440, height: 2600 });
  const foot = () =>
    page.evaluate(() => {
      const panel = document.querySelector<HTMLElement>('[data-testid="build-wide-column"]')!;
      const ground = [...panel.children].find((child) => child.getAttribute("aria-hidden") === "true" && (child as HTMLElement).style.zIndex === "-1");
      return { drawn: (ground?.lastElementChild ?? panel).getBoundingClientRect().bottom, stands: panel.getBoundingClientRect().bottom, build: document.querySelector('[data-testid="build-steps-panel"]')!.getBoundingClientRect().bottom, pieces: Boolean(ground) };
    });
  const before = await foot();
  // The breadcrumb stands over the panel's top edge: the pieces the panel is drawn in never cover it.
  const crumb = (await page.locator('[data-slot="breadcrumb"]').first().boundingBox())!;
  const drawn = async () => (await page.screenshot({ clip: crumb })).toString("base64");
  const crumbAtRest = await drawn();
  await pressAndHold(page, "post-group-head");
  for (const ms of FRAMES) {
    await holdAt(page, ms);
    const now = await foot();
    expect(await drawn()).toBe(crumbAtRest);
    expect(now.pieces).toBe(true);
    // The panel's drawn foot stays as far under the build as it is at rest.
    expect(now.drawn - now.build).toBeCloseTo(before.drawn - before.build, 0);
  }
  await letGo(page);
  const hidden = await foot();
  expect(hidden.pieces).toBe(false);
  expect(hidden.drawn - hidden.build).toBeCloseTo(before.drawn - before.build, 0);
  await page.getByTestId("show-post").click();
  await expect.poll(async () => (await foot()).pieces).toBe(false);
  expect((await foot()).stands).toBeCloseTo(before.stands, -1);
  await close();
});

test("in the Map too, and nothing is kept for the next visit", async ({ browser }) => {
  const { page, close } = await open(browser, SIZES[0]);
  await page.getByTestId("post-group-head").click();
  await page.getByRole("group", { name: "How to look at the build" }).getByRole("button", { name: "Map" }).click();
  await page.locator("[data-moment-map]").waitFor({ timeout: 30_000 });
  await expect(page.getByTestId("expand-all")).toHaveCount(0);
  await page.getByTestId("show-post").click();
  await expect(page.getByTestId("post-group-head")).toBeVisible();
  await page.getByTestId("post-group-head").click();
  await expect(page.getByTestId("build-thread")).toBeHidden();
  await page.reload({ waitUntil: "load" });
  await expect(page.getByTestId("post-group-head")).toHaveAttribute("aria-expanded", "true", { timeout: 45_000 });
  await close();
});

test("with reduced motion it hides and shows at once", async ({ browser }) => {
  const { page, close } = await open(browser, SIZES[2], { reduced: true });
  const press = (id: string) =>
    page.evaluate(async (testId) => {
      document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click();
      await Promise.resolve();
      const group = document.querySelector<HTMLElement>('[data-testid="build-thread"]')!;
      return { copies: document.querySelectorAll("[data-show-post-copy]").length, display: getComputedStyle(group).display, opacity: getComputedStyle(group).opacity, running: document.getAnimations().filter((animation) => String(animation.id).startsWith("bm:")).length, focus: (document.activeElement as HTMLElement).dataset.testid };
    }, id);
  expect(await press("post-group-head")).toEqual({ copies: 0, display: "none", opacity: "1", running: 0, focus: "show-post" });
  expect(await press("show-post")).toEqual({ copies: 0, display: "flex", opacity: "1", running: 0, focus: "post-group-head" });
  await close();
});
