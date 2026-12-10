import { describe, it, expect } from "vitest";
import { t } from "../../core/locale.js";
import {
  isSupportedImage,
  isTooLarge,
  checkCooldown,
  noteChange,
  releaseChange,
  changeBranding,
  COOLDOWN_MS,
  MAX_IMAGE_BYTES,
} from "./branding.js";

describe("isSupportedImage", () => {
  it("accepts png, jpeg and gif content types", () => {
    expect(isSupportedImage({ contentType: "image/png", name: "a.png" })).toBe(true);
    expect(isSupportedImage({ contentType: "image/jpeg", name: "a.jpg" })).toBe(true);
    expect(isSupportedImage({ contentType: "image/gif", name: "a.gif" })).toBe(true);
  });

  it("rejects types Discord's image data does not accept", () => {
    expect(isSupportedImage({ contentType: "image/webp", name: "a.webp" })).toBe(false);
    expect(isSupportedImage({ contentType: "image/avif", name: "a.avif" })).toBe(false);
    expect(isSupportedImage({ contentType: "text/plain", name: "a.png" })).toBe(false);
  });

  it("falls back to the extension when the content type is missing", () => {
    expect(isSupportedImage({ contentType: null, name: "photo.png" })).toBe(true);
    expect(isSupportedImage({ contentType: null, name: "photo.JPEG" })).toBe(true);
    expect(isSupportedImage({ contentType: null, name: "photo.webp" })).toBe(false);
    expect(isSupportedImage({ contentType: null, name: "noextension" })).toBe(false);
  });
});

describe("isTooLarge", () => {
  it("accepts up to and including 8 MB", () => {
    expect(isTooLarge({ size: 1024 })).toBe(false);
    expect(isTooLarge({ size: MAX_IMAGE_BYTES })).toBe(false);
  });

  it("rejects one byte over 8 MB", () => {
    expect(isTooLarge({ size: MAX_IMAGE_BYTES + 1 })).toBe(true);
  });

  it("accepts an unknown size and lets Discord decide", () => {
    expect(isTooLarge({})).toBe(false);
  });
});

describe("per-guild cooldown", () => {
  it("allows the first change", () => {
    expect(checkCooldown("g-fresh", 1_000)).toBe(0);
  });

  it("blocks for 5 minutes after a change, then frees", () => {
    noteChange("g-a", 1_000);
    expect(checkCooldown("g-a", 1_000)).toBe(COOLDOWN_MS);
    expect(checkCooldown("g-a", 1_000 + COOLDOWN_MS - 1)).toBe(1);
    expect(checkCooldown("g-a", 1_000 + COOLDOWN_MS)).toBe(0);
  });

  it("keeps guilds independent", () => {
    noteChange("g-b", 5_000);
    expect(checkCooldown("g-c", 5_000)).toBe(0);
  });

  it("releases the guild on failure", () => {
    noteChange("g-d", 1_000);
    releaseChange("g-d");
    expect(checkCooldown("g-d", 1_000)).toBe(0);
  });
});

function makeInteraction({ guildId, fail } = {}) {
  const edits = [];
  const replies = [];
  const me = {
    editMe: async (patch) => {
      edits.push(patch);
      if (fail) {
        throw fail;
      }
    },
  };
  return {
    guildId,
    user: { tag: "admin#0001" },
    guild: { members: { fetchMe: async () => me } },
    deferReply: async () => {},
    editReply: async (content) => replies.push(content),
    reply: async (payload) => replies.push(payload.content),
    edits,
    replies,
  };
}

describe("changeBranding", () => {
  it("applies the patch, records a reason, and confirms", async () => {
    const i = makeInteraction({ guildId: "h-ok" });
    await changeBranding(i, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    expect(i.edits[0].avatar).toBe("https://cdn/a.png");
    expect(i.edits[0].reason).toContain("admin#0001");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.avatar"));
  });

  it("refuses a second change inside the cooldown window", async () => {
    const i = makeInteraction({ guildId: "h-twice" });
    await changeBranding(i, "en", { banner: "https://cdn/b.png" }, "reply.config.branding.banner");
    await changeBranding(i, "en", { banner: "https://cdn/c.png" }, "reply.config.branding.banner");
    expect(i.edits).toHaveLength(1);
    expect(i.replies[1]).toBe(t("en", "reply.config.branding.cooldown", { minutes: 5 }));
  });

  it("does not block another guild", async () => {
    const a = makeInteraction({ guildId: "h-guild-a" });
    const b = makeInteraction({ guildId: "h-guild-b" });
    await changeBranding(a, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    await changeBranding(b, "en", { avatar: "https://cdn/b.png" }, "reply.config.branding.avatar");
    expect(b.edits).toHaveLength(1);
  });

  it("releases the cooldown when the change fails", async () => {
    const fail = Object.assign(new Error("boom"), { status: 500 });
    const i = makeInteraction({ guildId: "h-fail", fail });
    await changeBranding(i, "en", { avatar: "https://cdn/a.png" }, "reply.config.branding.avatar");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.failed", { code: "unknown" }));
    expect(checkCooldown("h-fail")).toBe(0);
  });

  it("reports a 429 as a rate limit in minutes", async () => {
    const fail = Object.assign(new Error("429"), { status: 429, rawError: { retry_after: 120 } });
    const i = makeInteraction({ guildId: "h-429", fail });
    await changeBranding(i, "en", { banner: "https://cdn/a.png" }, "reply.config.branding.banner");
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.rateLimited", { minutes: 2 }));
  });

  it("clears both images in one call", async () => {
    const i = makeInteraction({ guildId: "h-reset" });
    await changeBranding(
      i,
      "en",
      { avatar: null, banner: null },
      "reply.config.branding.reset.both",
    );
    expect(i.edits[0]).toEqual({
      avatar: null,
      banner: null,
      reason: expect.stringContaining("admin#0001"),
    });
    expect(i.replies[0]).toBe(t("en", "reply.config.branding.reset.both"));
  });
});
