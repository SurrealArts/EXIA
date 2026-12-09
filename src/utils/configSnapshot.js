import { invalidateCache } from "./queryCache.js";

/**
 * Snapshot current config tables into a portable object.
 * @param {import('better-sqlite3').Database} db
 * @param {string} guildId
 * @returns {{ modules: object[], thresholds: object[], regex: object[] }}
 */
export function snapshotConfig(db, guildId) {
  const modules = db
    .prepare(
      "SELECT module_name, weight, is_critical, is_enabled FROM ModuleWeights WHERE guild_id = ?",
    )
    .all(guildId);

  const thresholds = db
    .prepare(
      "SELECT pressure_tier, action, message_delete_seconds, pressure FROM ThresholdActions WHERE guild_id = ?",
    )
    .all(guildId);

  const regex = db
    .prepare(
      "SELECT rule_identifier, pattern, threat_weight, is_critical FROM RegexRules WHERE guild_id = ?",
    )
    .all(guildId);

  return { modules, thresholds, regex };
}

/**
 * Restore config tables from a snapshot object.
 * @param {import('better-sqlite3').Database} db
 * @param {string} guildId
 * @param {{ modules?: object[], thresholds?: object[], regex?: object[] }} data
 */
export function restoreConfig(db, guildId, data) {
  const clearModule = db.prepare("DELETE FROM ModuleWeights WHERE guild_id = ?");
  const clearThresholds = db.prepare("DELETE FROM ThresholdActions WHERE guild_id = ?");
  const clearRegex = db.prepare("DELETE FROM RegexRules WHERE guild_id = ?");

  const insModule = db.prepare(
    "INSERT INTO ModuleWeights (guild_id, module_name, weight, is_critical, is_enabled) VALUES (?, ?, ?, ?, ?)",
  );
  const insThreshold = db.prepare(
    "INSERT INTO ThresholdActions (guild_id, pressure_tier, action, message_delete_seconds, pressure) VALUES (?, ?, ?, ?, ?)",
  );
  const insRegex = db.prepare(
    "INSERT INTO RegexRules (guild_id, rule_identifier, pattern, threat_weight, is_critical) VALUES (?, ?, ?, ?, ?)",
  );

  const transaction = db.transaction(() => {
    clearModule.run(guildId);
    for (const m of data.modules || []) {
      insModule.run(
        guildId,
        m.module_name ?? m.name,
        m.weight,
        m.is_critical ?? m.critical ?? 0,
        m.is_enabled ?? m.enabled ?? 0,
      );
    }

    clearThresholds.run(guildId);
    for (const t of data.thresholds || []) {
      insThreshold.run(
        guildId,
        t.pressure_tier ?? t.tier,
        t.action,
        t.message_delete_seconds ?? t.deleteSec ?? 120,
        t.pressure ?? 25,
      );
    }

    clearRegex.run(guildId);
    for (const r of data.regex || []) {
      insRegex.run(guildId, r.rule_identifier, r.pattern, r.threat_weight, r.is_critical);
    }
  });

  transaction();
  invalidateCache();
}
