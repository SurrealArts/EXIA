import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { clog } from "../utils/clog.js";
import { cachedGet } from "../utils/queryCache.js";

const LOG_TAG = "[src/core/locale.js]";

const __dirname = dirname(fileURLToPath(import.meta.url));
const LOCALES_DIR = join(__dirname, "..", "locales");

const locales = new Map();

let loaded = false;

// Locale codes accepted by the Discord API. Locale files use lowercase names
// (for example zh-tw.json), so the helpers below match them ignoring case.
const DISCORD_LOCALES = [
  "bg",
  "cs",
  "da",
  "de",
  "el",
  "en-GB",
  "en-US",
  "es-ES",
  "fi",
  "fr",
  "hi",
  "hr",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "lt",
  "nl",
  "no",
  "pl",
  "pt-BR",
  "ro",
  "ru",
  "sv-SE",
  "th",
  "tr",
  "uk",
  "vi",
  "zh-CN",
  "zh-TW",
];

export function loadLocales(dir = LOCALES_DIR) {
  locales.clear();

  const files = readdirSync(dir).filter((f) => f.endsWith(".json"));

  if (files.length === 0) {
    clog(console.warn, `${LOG_TAG} No locale files found in ${dir}`);
    loaded = true;
    return;
  }

  for (const file of files) {
    const lang = file.replace(".json", "");
    const filePath = join(dir, file);

    let data;
    try {
      const content = readFileSync(filePath, "utf-8");
      data = JSON.parse(content);
    } catch (err) {
      clog(console.error, `${LOG_TAG} Failed to load ${file}: ${err.message}`);
      continue;
    }

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      clog(console.error, `${LOG_TAG} ${file}: the root must be a JSON object — file skipped`);
      continue;
    }

    if (lang !== "en" && !toDiscordLocale(lang)) {
      clog(
        console.warn,
        `${LOG_TAG} ${file}: "${lang}" is not a Discord locale code — slash commands will not use this locale`,
      );
    }

    const map = new Map(Object.entries(data));
    locales.set(lang, map);
    clog(console.log, `${LOG_TAG} Loaded locale "${lang}" — ${map.size} keys`);
  }

  const enMap = locales.get("en");
  if (!enMap) {
    clog(console.error, `${LOG_TAG} en.json not found — no fallback available`);
    loaded = true;
    return;
  }

  for (const [lang, map] of locales) {
    if (lang === "en") {
      continue;
    }

    for (const [key, value] of map) {
      if (typeof value !== "string" || value.trim() === "") {
        clog(console.warn, `${LOG_TAG} ${lang}.json: key "${key}" has empty value`);
      }
    }

    for (const key of map.keys()) {
      if (!enMap.has(key)) {
        clog(
          console.warn,
          `${LOG_TAG} ${lang}.json: key "${key}" is not in en.json — remove it or add it to en.json`,
        );
      }
    }

    for (const key of enMap.keys()) {
      if (!map.has(key)) {
        clog(
          console.warn,
          `${LOG_TAG} ${lang}.json: missing key "${key}" (present in en.json) — will fall back to English`,
        );
      }
    }
  }

  loaded = true;
}

export function reloadLocales(dir = LOCALES_DIR) {
  clog(console.log, `${LOG_TAG} Reloading all locale files...`);
  const prevCount = locales.size;
  loadLocales(dir);
  clog(
    console.log,
    `${LOG_TAG} Reload complete — ${locales.size} locales loaded (was ${prevCount})`,
  );
}

export function t(lang, key, vars = {}) {
  if (!loaded) {
    loadLocales();
  }
  const langMap = locales.get(lang);

  if (!langMap || !langMap.has(key)) {
    if (lang !== "en") {
      clog(
        console.warn,
        `${LOG_TAG} Missing key "${key}" for language "${lang}" — falling back to en`,
      );
      const enMap = locales.get("en");
      if (enMap && enMap.has(key)) {
        return interpolate(enMap.get(key), vars, key);
      }
    }
    clog(console.warn, `${LOG_TAG} Missing key "${key}" in en.json — returning raw key`);
    return key;
  }

  const template = langMap.get(key);
  if (!template || typeof template !== "string") {
    clog(
      console.warn,
      `${LOG_TAG} Key "${key}" for language "${lang}" is empty — falling back to en`,
    );
    const enMap = locales.get("en");
    if (enMap && enMap.has(key)) {
      return interpolate(enMap.get(key), vars, key);
    }
    return key;
  }

  return interpolate(template, vars, key);
}

export function getGuildLanguage(db, guildId) {
  try {
    const row = cachedGet(
      db,
      "SELECT language FROM GuildConfiguration WHERE guild_id = ?",
      guildId,
    );
    const lang = row?.language || "en";
    if (lang !== "en" && !localeExists(lang)) {
      clog(
        console.warn,
        `${LOG_TAG} Guild ${guildId} language "${lang}" has no locale file — using en`,
      );
      return "en";
    }
    return lang;
  } catch {
    return "en";
  }
}

export function resolveInteractionLang(interaction, db, guildId) {
  const lang = toFileLang(interaction?.locale);
  if (lang && lang !== "en") {
    return lang;
  }
  return getGuildLanguage(db, guildId);
}

/**
 * Build the `*_localizations` object for a slash command, option or choice.
 * Every locale file that maps to a Discord locale code is included, so adding
 * a locale only needs a new JSON file in src/locales.
 * @param {string} key
 * @param {Record<string, string|number>} [vars]
 * @returns {Record<string, string>}
 */
export function localizations(key, vars = {}) {
  if (!loaded) {
    loadLocales();
  }

  const result = {};
  for (const lang of locales.keys()) {
    const code = toDiscordLocale(lang);
    if (!code || lang === "en") {
      continue;
    }
    result[code] = t(lang, key, vars);
  }
  return result;
}

/**
 * List the languages that have a locale file, with the names shown in
 * /language. The order is readdir order; /language sorts the choices. English
 * names come first; the native name is used in replies.
 * @returns {{value: string, name: string, nativeName: string, nameLocalizations: Record<string, string>}[]}
 */
export function getAvailableLanguages() {
  if (!loaded) {
    loadLocales();
  }

  return [...locales.keys()].map((lang) => {
    const code = toDiscordLocale(lang) || lang;
    const nameLocalizations = {};

    for (const viewer of locales.keys()) {
      const viewerCode = toDiscordLocale(viewer);
      if (viewerCode) {
        nameLocalizations[viewerCode] = languageName(code, viewerCode);
      }
    }

    return {
      value: lang,
      name: languageName(code, "en"),
      nativeName: languageName(code, code),
      nameLocalizations,
    };
  });
}

/**
 * Return true when a locale file for this language is loaded.
 * @param {string} lang
 * @returns {boolean}
 */
export function localeExists(lang) {
  if (!loaded) {
    loadLocales();
  }
  return locales.has(lang);
}

/**
 * Get a language name in another language (for example "ja" in "en").
 * @param {string} code language to name
 * @param {string} inLocale language of the name
 * @returns {string}
 */
function languageName(code, inLocale) {
  try {
    return new Intl.DisplayNames([inLocale], { type: "language" }).of(code) || code;
  } catch {
    return code;
  }
}

/**
 * Map a Discord interaction locale (for example "zh-TW") to a locale file name
 * (for example "zh-tw"). Returns null when no file matches.
 * @param {string} [code]
 * @returns {string|null}
 */
function toFileLang(code) {
  if (typeof code !== "string" || code === "") {
    return null;
  }

  if (!loaded) {
    loadLocales();
  }

  const lower = code.toLowerCase();
  for (const lang of locales.keys()) {
    if (lang.toLowerCase() === lower) {
      return lang;
    }
  }

  const base = lower.split("-")[0];
  if (base !== lower) {
    for (const lang of locales.keys()) {
      if (lang.toLowerCase() === base) {
        return lang;
      }
    }
  }

  return null;
}

/**
 * Map a locale file name (for example "zh-tw") to a Discord locale code
 * (for example "zh-TW"). Returns null when Discord does not support it.
 * @param {string} lang
 * @returns {string|null}
 */
function toDiscordLocale(lang) {
  const lower = lang.toLowerCase();
  return DISCORD_LOCALES.find((code) => code.toLowerCase() === lower) || null;
}

function interpolate(template, vars, key) {
  if (!template) {
    return template;
  }

  const missing = [];
  const result = template.replace(/\{(\w+)\}/g, (_, name) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) {
      const val = vars[name];
      return val === null || val === undefined ? "" : String(val);
    }
    missing.push(name);
    return `{${name}}`;
  });

  if (missing.length > 0) {
    clog(
      console.warn,
      `${LOG_TAG} Key "${key}": missing variable(s) [${missing.join(", ")}] in provided vars`,
    );
  }

  return result;
}
