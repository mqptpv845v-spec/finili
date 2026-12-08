/**
 * Controlled AI replay suite.
 *
 * Runs the real multi-agent pipeline against a few golden workbooks and
 * verifies that AI output never reduces completeness relative to the local
 * baseline. This is intentionally opt-in because it calls paid models.
 *
 *   FINALI_AI_REPLAY=1 GEMINI_API_KEY=... npm run test:ai-replay
 *
 * Optional: FINALI_AI_REPLAY_FILES="a.xlsx,b.csv" (paths relative to Mediaplan/).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const enabled = process.env.FINALI_AI_REPLAY === "1";
const hasProvider = Boolean(
  process.env.GEMINI_API_KEY || process.env.DEEPSEEK_API_KEY
);

if (!enabled || !hasProvider) {
  console.log(
    "SKIP: AI replay requires FINALI_AI_REPLAY=1 and a configured AI provider key."
  );
  process.exit(0);
}

const ts = require("typescript");
const origResolve = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    request = path.join(process.cwd(), "src", request.slice(2));
  }
  return origResolve.call(this, request, parent, isMain, options);
};

require.extensions[".ts"] = function compileTs(mod, filename) {
  const source = fs.readFileSync(filename, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
      resolveJsonModule: true,
    },
    fileName: filename,
  });
  mod._compile(compiled.outputText, filename);
};

process.env.FINALI_DISABLE_AI_CACHE = "1";

const {
  parseMediaPlanBufferLocal,
  reconcileAIPlanWithLocal,
} = require("@/lib/plan/excelParser");
const {
  runMultiAgentPlanAnalysis,
} = require("@/lib/plan/agents/orchestrator");

const defaultFiles = [
  "Spec. SoMe & Programatic.xlsx",
  "CDON_Medieplan_H2_2026_Materialspec 2.xlsx",
  "Spec-mockups/Medieplan_Kaffebaren_Print_OOH_SoMe.csv",
];

const requested = process.env.FINALI_AI_REPLAY_FILES
  ? process.env.FINALI_AI_REPLAY_FILES.split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  : defaultFiles;

const report = [];

for (const relPath of requested) {
  const full = path.join(process.cwd(), "Mediaplan", relPath);
  if (!fs.existsSync(full)) {
    console.log(`SKIP: ${relPath} not found`);
    continue;
  }

  const fileName = path.basename(full);
  const local = parseMediaPlanBufferLocal(fs.readFileSync(full), fileName);
  const started = Date.now();
  const ai = await runMultiAgentPlanAnalysis({ payload: local.sanitized });
  const elapsedMs = Date.now() - started;

  assert.ok(
    ai.formats.length > 0,
    `${relPath}: AI returned no formats (local had ${local.plan.formats.length})`
  );

  const reconciled = reconcileAIPlanWithLocal({
    sanitized: local.sanitized,
    localPlan: local.plan,
    aiFormats: ai.formats,
    aiDeliveryNotes: ai.deliveryNotes,
    clientName: ai.clientName,
    campaignName: ai.campaignName,
    provider: ai.provider,
    model: ai.model,
    agentTimingsMs: ai.agentTimingsMs,
    missingSpecsLogged: ai.missingSpecsLogged,
  });

  const entry = {
    file: relPath,
    localCount: local.plan.formats.length,
    aiCount: ai.formats.length,
    finalCount: reconciled.formats.length,
    mergedLocalFormats:
      reconciled.parseReport?.reconciliation?.mergedLocalFormats ?? 0,
    recoveredSheets:
      reconciled.parseReport?.reconciliation?.recoveredSheets ?? [],
    elapsedMs,
    provider: ai.provider,
    model: ai.model,
  };

  assert.ok(
    entry.finalCount >= entry.localCount,
    `${relPath}: reconciliation lost local formats (${entry.finalCount} < ${entry.localCount})`
  );

  report.push(entry);
  console.log(
    `PASS: ${relPath} -- local ${entry.localCount}, AI ${entry.aiCount}, final ${entry.finalCount}, ${elapsedMs}ms`
  );
}

fs.mkdirSync(path.join(process.cwd(), ".data"), { recursive: true });
fs.writeFileSync(
  path.join(process.cwd(), ".data", "ai-replay-report.json"),
  JSON.stringify({ at: new Date().toISOString(), report }, null, 2)
);

console.log(`\nAI replay complete: ${report.length} workbook(s).`);