import { afterEach, describe, expect, it, vi } from "vitest";
import { getAvailableLanguages } from "../core/locale.js";
import { languageCommand, buildLanguageChoices, MAX_LANGUAGE_CHOICES } from "./language.js";

function languageEntry(value, name) {
  return { value, name, nameLocalizations: {} };
}

function fakeLanguages(count) {
  return Array.from({ length: count }, (_, i) =>
    languageEntry(`lang-${String(i).padStart(2, "0")}`, `Lang ${i}`),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("buildLanguageChoices", () => {
  it("maps the choices and keeps English first", () => {
    const choices = buildLanguageChoices([
      languageEntry("zh-TW", "Chinese (Taiwan)"),
      languageEntry("en", "English"),
      languageEntry("ja", "Japanese"),
      languageEntry("de", "German"),
    ]);

    expect(choices).toEqual([
      { name: "English", value: "en", name_localizations: {} },
      { name: "German", value: "de", name_localizations: {} },
      { name: "Japanese", value: "ja", name_localizations: {} },
      { name: "Chinese (Taiwan)", value: "zh-TW", name_localizations: {} },
    ]);
  });

  it("keeps 25 choices, drops the last in sorted order and logs it", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const choices = buildLanguageChoices([
      languageEntry("en", "English"),
      ...fakeLanguages(MAX_LANGUAGE_CHOICES),
    ]);

    expect(choices).toHaveLength(MAX_LANGUAGE_CHOICES);
    expect(choices[0].value).toBe("en");
    expect(choices.at(-1).value).toBe(`lang-${String(MAX_LANGUAGE_CHOICES - 2).padStart(2, "0")}`);
    expect(error).toHaveBeenCalledTimes(1);
    expect(error.mock.calls[0][0]).toContain(
      `lang-${String(MAX_LANGUAGE_CHOICES - 1).padStart(2, "0")}`,
    );
    expect(error.mock.calls[0][0]).toContain(String(MAX_LANGUAGE_CHOICES));
  });

  it("does not log when the locale count fits", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    buildLanguageChoices(fakeLanguages(MAX_LANGUAGE_CHOICES));
    expect(error).not.toHaveBeenCalled();
  });
});

describe("/language command", () => {
  const json = languageCommand.toJSON();
  const languageOption = json.options.find((option) => option.name === "language");

  it("builds one choice per available language, English first", () => {
    const available = getAvailableLanguages().map((language) => language.value);
    const values = languageOption.choices.map((choice) => choice.value);

    expect(values[0]).toBe("en");
    expect(values).toHaveLength(Math.min(available.length, MAX_LANGUAGE_CHOICES));
    expect(values.every((value) => available.includes(value))).toBe(true);
  });

  it("localizes the option description and the choice names", () => {
    expect(languageOption.description_localizations.ja).toBeTruthy();
    expect(languageOption.description_localizations["zh-TW"]).toBeTruthy();
    expect(languageOption.description_localizations).not.toHaveProperty("en");

    const english = languageOption.choices.find((choice) => choice.value === "en");
    expect(english.name).toBe("English");
    expect(english.name_localizations.ja).toBe("英語");
  });
});
