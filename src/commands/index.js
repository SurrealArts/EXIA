import { configCommand } from "./configuration.js";
import { actionsCommand } from "./appeals.js";
import { profilesCommand } from "./profiles.js";
import { raidCommand } from "./raid.js";
import { debugCommand } from "./debug.js";
import { helpCommand } from "./help.js";
import { languageCommand } from "./language.js";

/**
 * Every slash command builder, in registration order. This is the single source
 * of truth for which commands exist: the client registers this list, and
 * src/events/interactionCreate.js must have a handler for each name.
 */
export const commands = [
  configCommand,
  actionsCommand,
  profilesCommand,
  raidCommand,
  debugCommand,
  helpCommand,
  languageCommand,
];
