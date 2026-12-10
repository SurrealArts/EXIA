import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  loadLocales,
  reloadLocales,
  t,
  getGuildLanguage,
  localizations,
  getAvailableLanguages,
  resolveInteractionLang,
  localeExists,
} from "./locale.js";
import { invalidateCache } from "../utils/queryCache.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REAL_LOCALES_DIR = path.join(__dirname, "..", "locales");

// Tests write locale files. Use a temp copy so other test files that load the
// real locales never see a half-written file.
const TEST_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "exia-locales-"));
const ORIGINALS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "exia-locales-originals-"));

function copyRealLocales(to) {
  for (const file of fs.readdirSync(REAL_LOCALES_DIR)) {
    if (file.endsWith(".json")) {
      fs.copyFileSync(path.join(REAL_LOCALES_DIR, file), path.join(to, file));
    }
  }
}

beforeAll(() => {
  copyRealLocales(TEST_DIR);
  copyRealLocales(ORIGINALS_DIR);
});

afterAll(() => {
  loadLocales();
  fs.rmSync(TEST_DIR, { recursive: true, force: true });
  fs.rmSync(ORIGINALS_DIR, { recursive: true, force: true });
});

// Purge files written by earlier tests, then restore the real locale files.
beforeEach(() => {
  for (const file of fs.readdirSync(TEST_DIR)) {
    fs.rmSync(path.join(TEST_DIR, file), { force: true });
  }
  for (const file of fs.readdirSync(ORIGINALS_DIR)) {
    fs.copyFileSync(path.join(ORIGINALS_DIR, file), path.join(TEST_DIR, file));
  }
});

function writeLocale(file, data) {
  fs.writeFileSync(path.join(TEST_DIR, file), JSON.stringify(data, null, 2), "utf-8");
}

function readLocale(file) {
  return JSON.parse(fs.readFileSync(path.join(TEST_DIR, file), "utf-8"));
}

function readOriginal(file) {
  return JSON.parse(fs.readFileSync(path.join(ORIGINALS_DIR, file), "utf-8"));
}

function guildDb(language) {
  return {
    prepare: () => ({
      get: () => (language ? { language } : null),
    }),
  };
}

describe("loadLocales", () => {
  it("loads en.json and ja.json", () => {
    loadLocales(TEST_DIR);
    const result = t("en", "command.config.description");
    expect(result).toBe("Configure EXIA moderation settings");
    const jaResult = t("ja", "command.config.description");
    expect(jaResult).toBe("EXIA モデレーション設定を構成");
  });

  it("falls back to en when key is missing in ja", () => {
    writeLocale("ja.json", {});
    loadLocales(TEST_DIR);
    const result = t("ja", "command.config.description");
    expect(result).toBe("Configure EXIA moderation settings");
  });

  it("returns the key when missing in all locales", () => {
    loadLocales(TEST_DIR);
    const result = t("en", "nonexistent.key");
    expect(result).toBe("nonexistent.key");
  });

  it("falls back to en when lang has no locale file", () => {
    loadLocales(TEST_DIR);
    const result = t("fr", "command.config.description");
    expect(result).toBe("Configure EXIA moderation settings");
  });
});

describe("t() interpolation", () => {
  beforeEach(() => {
    writeLocale("en.json", {
      "test.simple": "Hello {name}",
      "test.multi": "{a} and {b}",
      "test.noVars": "Static text",
      "test.missing": "Missing {x} here",
      "test.unicode": "⚠️ **{name}** in **{place}**",
    });
    loadLocales(TEST_DIR);
  });

  it("interpolates a single variable", () => {
    expect(t("en", "test.simple", { name: "World" })).toBe("Hello World");
  });

  it("interpolates multiple variables", () => {
    expect(t("en", "test.multi", { a: "1", b: "2" })).toBe("1 and 2");
  });

  it("returns static text with no vars", () => {
    expect(t("en", "test.noVars")).toBe("Static text");
  });

  it("handles unicode and markdown in templates", () => {
    expect(t("en", "test.unicode", { name: "Warning", place: "Server" })).toBe(
      "⚠️ **Warning** in **Server**",
    );
  });

  it("leaves missing variable placeholders intact", () => {
    const result = t("en", "test.missing", {});
    expect(result).toBe("Missing {x} here");
  });

  it("handles null/undefined variable values as empty", () => {
    expect(t("en", "test.simple", { name: null })).toBe("Hello ");
    expect(t("en", "test.simple", { name: undefined })).toBe("Hello ");
  });
});

describe("getGuildLanguage", () => {
  beforeEach(() => {
    invalidateCache();
  });

  it("returns 'en' for guild without language set", () => {
    expect(getGuildLanguage(guildDb(null), "guild1")).toBe("en");
  });

  it("returns the stored language", () => {
    expect(getGuildLanguage(guildDb("ja"), "guild1")).toBe("ja");
  });
});

describe("reloadLocales", () => {
  beforeEach(() => {
    loadLocales(TEST_DIR);
  });

  it("reloads updated locale files", () => {
    writeLocale("en.json", {
      ...readLocale("en.json"),
      "test.dynamic": "Dynamic value",
    });
    reloadLocales(TEST_DIR);
    expect(t("en", "test.dynamic")).toBe("Dynamic value");
  });
});

describe("localizations", () => {
  beforeEach(() => {
    loadLocales(TEST_DIR);
  });

  it("builds one entry per Discord locale and skips en", () => {
    const result = localizations("command.config.description");
    expect(result).not.toHaveProperty("en");
    expect(result.ja).toBe(t("ja", "command.config.description"));
    expect(result["zh-CN"]).toBe(t("zh-cn", "command.config.description"));
    expect(result["zh-TW"]).toBe(t("zh-tw", "command.config.description"));
  });

  it("interpolates variables for every locale", () => {
    const result = localizations("reply.language.set", { language: "日本語" });
    expect(result.ja).toContain("日本語");
    expect(result["zh-TW"]).toContain("日本語");
  });

  it("picks up a new locale file without code changes", () => {
    writeLocale("de.json", {
      ...readOriginal("en.json"),
      "command.config.description": "EXIA Moderations-Einstellungen",
    });
    loadLocales(TEST_DIR);

    expect(localizations("command.config.description").de).toBe("EXIA Moderations-Einstellungen");
  });

  it("skips a locale file that Discord does not support", () => {
    writeLocale("xx-test.json", {
      ...readOriginal("en.json"),
      "command.config.description": "Test language",
    });
    loadLocales(TEST_DIR);

    const result = localizations("command.config.description");
    expect(result).not.toHaveProperty("xx-test");
    expect(result).not.toHaveProperty("XX-TEST");
    expect(localeExists("xx-test")).toBe(true);
  });
});

describe("getAvailableLanguages", () => {
  beforeEach(() => {
    loadLocales(TEST_DIR);
  });

  it("lists every locale file", () => {
    const values = getAvailableLanguages().map((language) => language.value);
    expect(values).toEqual(expect.arrayContaining(["en", "ja", "zh-cn", "zh-tw"]));
  });

  it("names the languages in English and in the language itself", () => {
    const languages = getAvailableLanguages();
    const en = languages.find((language) => language.value === "en");
    const ja = languages.find((language) => language.value === "ja");

    expect(en.name).toBe("English");
    expect(ja.name).toBe("Japanese");
    expect(ja.nativeName).toBe("日本語");
  });

  it("has a localized name for the supported viewer locales", () => {
    const en = getAvailableLanguages().find((language) => language.value === "en");
    expect(en.nameLocalizations.ja).toBe("英語");
    expect(en.nameLocalizations["zh-TW"]).toBe("英文");
  });

  it("includes a new locale file without code changes", () => {
    writeLocale("de.json", readOriginal("en.json"));
    loadLocales(TEST_DIR);

    const de = getAvailableLanguages().find((language) => language.value === "de");
    expect(de).toBeDefined();
    expect(de.name).toBe("German");
    expect(de.nativeName).toBe("Deutsch");
  });
});

describe("localeExists", () => {
  beforeEach(() => {
    loadLocales(TEST_DIR);
  });

  it("is true for a loaded file and false for a missing language", () => {
    expect(localeExists("ja")).toBe(true);
    expect(localeExists("fr")).toBe(false);
  });
});

describe("resolveInteractionLang", () => {
  beforeEach(() => {
    invalidateCache();
    loadLocales(TEST_DIR);
  });

  it("maps a Discord locale to its locale file", () => {
    expect(resolveInteractionLang({ locale: "zh-TW" }, guildDb(null), "guild1")).toBe("zh-tw");
    expect(resolveInteractionLang({ locale: "zh-CN" }, guildDb(null), "guild1")).toBe("zh-cn");
  });

  it("maps a region subtag to the base language file", () => {
    expect(resolveInteractionLang({ locale: "ja-JP" }, guildDb(null), "guild1")).toBe("ja");
  });

  it("uses the guild language for en-US", () => {
    expect(resolveInteractionLang({ locale: "en-US" }, guildDb("ja"), "guild1")).toBe("ja");
  });

  it("uses the guild language for a locale without a file", () => {
    expect(resolveInteractionLang({ locale: "fr" }, guildDb("ja"), "guild1")).toBe("ja");
  });

  it("uses the guild language when the interaction has no locale", () => {
    expect(resolveInteractionLang({}, guildDb("ja"), "guild1")).toBe("ja");
  });

  it("falls back to en when the guild language has no file", () => {
    expect(resolveInteractionLang({ locale: "fr" }, guildDb("fr"), "guild1")).toBe("en");
  });
});
