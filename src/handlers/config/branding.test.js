import { describe, it, expect } from "vitest";
import {
  isSupportedImage,
  isTooLarge,
  checkCooldown,
  noteChange,
  releaseChange,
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
