import { SlashCommandBuilder } from "discord.js";
import { t, localizations } from "../core/locale.js";

export const helpCommand = new SlashCommandBuilder()
  .setName("help")
  .setDescription(t("en", "command.help.description"))
  .setDescriptionLocalizations(localizations("command.help.description"));
