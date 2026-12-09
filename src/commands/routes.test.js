import { describe, expect, it } from "vitest";
import { configCommand } from "./configuration.js";
import { commands } from "./index.js";
import { commandHandlers } from "../events/interactionCreate.js";
import { configRoutes } from "../handlers/config/index.js";

const SUB_COMMAND = 1;
const SUB_COMMAND_GROUP = 2;

/**
 * Enumerate every subcommand the /config builder declares, as "<group>:<sub>"
 * keys ("" for the group when the subcommand is top-level).
 * @param {ReturnType<typeof configCommand.toJSON>} commandJson
 */
function declaredSubcommands(commandJson) {
  const keys = [];

  for (const option of commandJson.options ?? []) {
    if (option.type === SUB_COMMAND) {
      keys.push(`:${option.name}`);
    } else if (option.type === SUB_COMMAND_GROUP) {
      for (const sub of option.options ?? []) {
        keys.push(`${option.name}:${sub.name}`);
      }
    }
  }

  return keys;
}

const registeredCommands = commands.map((command) => command.name);
const handledCommands = Object.keys(commandHandlers);

describe("slash command routing", () => {
  it("registers slash commands", () => {
    expect(registeredCommands.length).toBeGreaterThan(0);
  });

  it("has a handler for every registered command", () => {
    const missing = registeredCommands.filter((name) => !(name in commandHandlers));
    expect(missing, `no handler registered for: ${missing.join(", ")}`).toEqual([]);
  });

  it("has no handler for an unregistered command", () => {
    const extra = handledCommands.filter((name) => !registeredCommands.includes(name));
    expect(extra, `dead handler registered for: ${extra.join(", ")}`).toEqual([]);
  });

  it("maps every command to a handler function", () => {
    const broken = handledCommands.filter((name) => typeof commandHandlers[name] !== "function");
    expect(broken, `command without a handler function: ${broken.join(", ")}`).toEqual([]);
  });
});

const declared = declaredSubcommands(configCommand.toJSON());
const routed = Object.keys(configRoutes);

describe("/config subcommand routing", () => {
  it("declares subcommands to route", () => {
    expect(declared.length).toBeGreaterThan(0);
  });

  it("has a handler for every declared subcommand", () => {
    const missing = declared.filter((key) => !(key in configRoutes));
    expect(missing, `no handler registered for: ${missing.join(", ")}`).toEqual([]);
  });

  it("has no handler for an undeclared subcommand", () => {
    const extra = routed.filter((key) => !declared.includes(key));
    expect(extra, `dead route registered for: ${extra.join(", ")}`).toEqual([]);
  });

  it("maps every route to a handler function", () => {
    const broken = routed.filter((key) => typeof configRoutes[key] !== "function");
    expect(broken, `route without a function: ${broken.join(", ")}`).toEqual([]);
  });
});
