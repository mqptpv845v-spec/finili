import assert from "node:assert/strict";
import fs from "node:fs";
import Module, { createRequire } from "node:module";
import path from "node:path";
import * as XLSX from "xlsx";

const require = createRequire(import.meta.url);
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

const { jsonSpecRepository } = require("@/lib/plan/specHub/repository");
const {
  buildDeliverableFilename,
  idmlTemplateSpec,
} = require("@/lib/plan/formatHelpers");
const { buildIdmlBytes, buildDigitalSvgBytes } = require("@/lib/plan/idmlGenerator");
const {
  sanitizeWorkbookBuffer,
  serializeSanitizedForAI,
} = require("@/lib/plan/privacySanitizer");
const {
  parseDimensionValue,
  parseMultipleDimensionValues,
  parseMediaPlanBufferLocal,
  parseMediaPlanTextLocal,
} = require("@/lib/plan/excelParser");
const { buildPlanBriefText } = require("@/lib/plan/planExport");
const {
  extractCreativeParts,
  getFormatVariantLabel,
  groupFormatsByCreative,
} = require("@/types/mediaPlan");
const { SAMPLE_CAMPAIGN_PLAN } = require("@/lib/plan/sampleCampaign");
const { computePlanCacheKey } = require("@/lib/plan/agents/orchestrator");
const { tryBuildFastSingleTableLayout } = require("@/lib/plan/agents/layoutAgent");

let passed = 0;

function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

// 1. Spec Hub integrity
check("Spec Hub integrity (>=240 specs, 0 dupes, 0 placeholders, ICC & OOH checks)", () => {
  const specs = jsonSpecRepository.listAll();
  assert.ok(specs.length >= 240, `Expected >=240 specs, got ${specs.length}`);

  const ids = new Set();
  for (const s of specs) {
    assert.ok(!ids.has(s.id), `Duplicate spec id: ${s.id}`);
    ids.add(s.id);
    assert.ok(
      !JSON.stringify(s).includes("PLACEHOLDER"),
      `Placeholder found in spec ${s.id}`
    );
    if (s.id.startsWith("bonnier-magazine-")) {
      assert.equal(s.bleedMm, 3, `${s.id} bleedMm should be 3`);
      assert.equal(s.safeMarginMm, 5, `${s.id} safeMarginMm should be 5`);
      assert.equal(s.minDpi, 300, `${s.id} minDpi should be 300`);
      assert.ok(
        s.colorProfile.includes("PSOcoated_v3.icc"),
        `${s.id} colorProfile mismatch: ${s.colorProfile}`
      );
    }
  }

  const oohJson = JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "src/data/spec-hub/ooh.json"), "utf8")
  );
  for (const r of oohJson) {
    assert.equal(
      r.sectionCategory,
      "Out of Home (OOH)",
      `OOH spec ${r.id} has wrong sectionCategory: ${r.sectionCategory}`
    );
  }
});

// 2. IDML 1:10 scaling & Digital SVG
check("IDML 1:10 scaling (4000x2000 mm -> 400x200 mm), mimetype entry, Digital SVG", () => {
  const billboard = SAMPLE_CAMPAIGN_PLAN.formats.find((f) => f.width === 4000 && f.height === 2000);
  assert.ok(billboard, "Sample campaign should include 4000x2000 mm Stortavla");

  const geom = idmlTemplateSpec(billboard);
  assert.ok(geom, "idmlTemplateSpec should return geometry for Stortavla");
  assert.equal(geom.scaleDenominator, 10);
  assert.equal(geom.docWidthMm, 400);
  assert.equal(geom.docHeightMm, 200);
  assert.ok(Math.max(geom.docWidthMm, geom.docHeightMm) <= 5486.4);

  const idmlBytes = buildIdmlBytes(billboard, {
    clientName: SAMPLE_CAMPAIGN_PLAN.clientName,
    campaignName: SAMPLE_CAMPAIGN_PLAN.campaignName,
  });
  assert.equal(idmlBytes[0], 0x50);
  assert.equal(idmlBytes[1], 0x4b);
  assert.equal(idmlBytes[2], 0x03);
  assert.equal(idmlBytes[3], 0x04);

  // Local file header: bytes 8-9 = compression method (0 = stored), bytes 26-27 = fname len, 28-29 = extra len
  const method = idmlBytes[8] | (idmlBytes[9] << 8);
  const nameLen = idmlBytes[26] | (idmlBytes[27] << 8);
  const firstEntryName = Buffer.from(idmlBytes.slice(30, 30 + nameLen)).toString("utf8");
  assert.equal(firstEntryName, "mimetype");
  assert.equal(method, 0, "mimetype entry must be stored uncompressed");

  const idmlAscii = Buffer.from(idmlBytes).toString("utf8");
  assert.ok(idmlAscii.includes("SCALE 1:10"), "IDML should include SCALE 1:10 guide label");

  const someStory = SAMPLE_CAMPAIGN_PLAN.formats.find(
    (f) => f.unit === "px" && f.width === 1080 && f.height === 1920
  );
  assert.ok(someStory, "Sample campaign should include 1080x1920 px format");
  const svgResult = buildDigitalSvgBytes(someStory);
  const svgText = Buffer.from(svgResult.bytes).toString("utf8");
  assert.ok(svgText.includes("<svg") && svgText.includes('viewBox="0 0 1080 1920"'));
});

// 3. Privacy Sanitizer (stacked tables past row 30, financial scrub, role emails, booking/delivery codes)
check("Privacy Sanitizer strips stacked-table financials & PII, preserves delivery emails & codes", () => {
  const rows = [
    ["Publicist", "Format", "Storlek", "Bokningsnummer", "Delivery code", "Materialleverans", "Netto", "Kostnad", "Kontakt"],
    ["Dagens Nyheter", "Helsida", "248x372 mm", "SB025802", "BSY15SPX5Q4BLK7T", "material@bonniernews.se", "45000", "55000", "anna.andersson@byra.se"],
  ];
  while (rows.length < 30) {
    rows.push([]);
  }
  rows.push(["Platform", "Placement", "Size", "Ordernummer", "Leveransadress", "CPM", "Rabatt", "Telefon"]);
  rows.push(["SvD", "Helsida", "248x372 mm", "SVD-991", "annons@dn.se", "250 kr", "30%", "070-123 45 67"]);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, "Media");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  const sanitized = sanitizeWorkbookBuffer(buf, "privacy-test.xlsx");
  const text = serializeSanitizedForAI(sanitized);

  assert.ok(!text.includes("45000"), "Top table Netto value should be redacted");
  assert.ok(!text.includes("55000"), "Top table Kostnad value should be redacted");
  assert.ok(!text.includes("250 kr"), "Stacked table CPM beyond row 30 should be redacted");
  assert.ok(!text.includes("30%"), "Stacked table Rabatt beyond row 30 should be redacted");
  assert.ok(!text.includes("anna.andersson@byra.se"), "Personal email must be redacted");
  assert.ok(!text.includes("070-123 45 67"), "Phone number must be redacted");

  assert.ok(text.includes("material@bonniernews.se"), "Role email material@ must be preserved");
  assert.ok(text.includes("annons@dn.se"), "Role email annons@ must be preserved");
  assert.ok(text.includes("SB025802"), "Booking number must be preserved");
  assert.ok(text.includes("BSY15SPX5Q4BLK7T"), "Delivery code must be preserved");
});

// 4. Dimension & ratio parser checks
check("Dimension & ratio parser converts SoMe ratios accurately without breaking cm/mm", () => {
  assert.deepEqual(parseDimensionValue("1x1", undefined, "Meta"), { width: 1080, height: 1080, unit: "px" });
  assert.deepEqual(parseDimensionValue("4x5", undefined, "Meta"), { width: 1080, height: 1350, unit: "px" });
  assert.deepEqual(parseDimensionValue("9x16", undefined, "TikTok"), { width: 1080, height: 1920, unit: "px" });
  assert.deepEqual(parseDimensionValue("16x9", undefined, "YouTube"), { width: 1920, height: 1080, unit: "px" });
  assert.deepEqual(parseDimensionValue("4x3", undefined, "Reddit"), { width: 1440, height: 1080, unit: "px" });
  assert.deepEqual(parseDimensionValue("4x5 cm", undefined, "Print"), { width: 40, height: 50, unit: "mm" });
  assert.deepEqual(parseDimensionValue("70x100", undefined, "OOH Print"), { width: 700, height: 1000, unit: "mm" });

  // Multi-format delimiter splitting (without splitting visible area / min sizes)
  assert.equal(
    parseMultipleDimensionValues("980x300, 980x240, 250x600, 980x360", "px", "Display").length,
    4
  );
  assert.equal(
    parseMultipleDimensionValues("1080 x 1920 + 1920 x 1080 pixels", undefined, "DOOH").length,
    2
  );
  assert.equal(
    parseMultipleDimensionValues("118,5 x 175 cm (Visible: 116 x 171 cm)", undefined, "OOH").length,
    1
  );
  assert.equal(
    parseMultipleDimensionValues("1080 × 1080 px or 1080 × 1350 px", undefined, "Meta").length,
    1
  );
});

// 5. Campaign brief, deterministic cache key & delivery filenames
check("Campaign brief, cache key, and delivery filenames", () => {
  const brief = buildPlanBriefText(SAMPLE_CAMPAIGN_PLAN);
  assert.ok(brief.includes(SAMPLE_CAMPAIGN_PLAN.clientName));
  assert.ok(brief.includes(SAMPLE_CAMPAIGN_PLAN.campaignName));
  assert.ok(brief.includes("SCALE 1:10"));
  assert.ok(brief.includes("DN-88412") || brief.includes("24 Feb"));

  const billboard = SAMPLE_CAMPAIGN_PLAN.formats.find((f) => f.width === 4000 && f.height === 2000);
  const someStory = SAMPLE_CAMPAIGN_PLAN.formats.find(
    (f) => f.unit === "px" && f.width === 1080 && f.height === 1920
  );
  assert.ok(billboard && someStory);

  const billboardFile = buildDeliverableFilename(billboard, {
    clientName: SAMPLE_CAMPAIGN_PLAN.clientName,
    campaignName: SAMPLE_CAMPAIGN_PLAN.campaignName,
  });
  assert.ok(billboardFile.includes("4000x2000mm_1to10"), `Unexpected filename: ${billboardFile}`);
  assert.ok(billboardFile.endsWith(".pdf"));

  const storyFile = buildDeliverableFilename(someStory, {
    clientName: SAMPLE_CAMPAIGN_PLAN.clientName,
  });
  assert.ok(storyFile.includes("1080x1920px"), `Unexpected story filename: ${storyFile}`);

  const payloadA = {
    fileName: "test.xlsx",
    sheets: [{ name: "Sheet1", rows: [["Meta", "Story", "1080x1920 px"]] }],
    privacyReport: {
      financialColumnsRemoved: 0,
      emailsRedacted: 0,
      phonesRedacted: 0,
      rowsScanned: 1,
      rowsSent: 1,
    },
  };
  const payloadB = structuredClone(payloadA);
  const keyA = computePlanCacheKey(payloadA);
  const keyB = computePlanCacheKey(payloadB);
  assert.equal(keyA, keyB);

  payloadB.sheets[0].rows[0][2] = "1080x1350 px";
  assert.notEqual(keyA, computePlanCacheKey(payloadB));
});

// 6. Real Mediaplan/ golden workbook checks
const mediaplanDir = path.join(process.cwd(), "Mediaplan");
if (fs.existsSync(mediaplanDir)) {
  const parseLocalFile = (relPath) => {
    const full = path.join(mediaplanDir, relPath);
    const buf = fs.readFileSync(full);
    return parseMediaPlanBufferLocal(buf, path.basename(full));
  };

  check("Mediaplan golden: Fjallbrygg", () => {
    const res = parseLocalFile("Spec-mockups/Materialspecifikation - Fjallbrygg Vinterkampanj 2026-2027 revB.xlsx");
    const formats = res.plan.formats;
    assert.ok(formats.length >= 70 && formats.length <= 95, `Unexpected count: ${formats.length}`);
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(formats.filter((f) => f.sourceSheet === "SOCIAL COPY").length, 0);
    assert.equal(formats.filter((f) => f.width > 0 && f.width <= 30 && f.height <= 30).length, 0);
  });

  check("Mediaplan golden: KlaraTand", () => {
    const res = parseLocalFile("Spec-mockups/Spec_SoMe_Programmatic_KlaraTand_Varkampanj_UTKAST.xlsx");
    const formats = res.plan.formats;
    assert.ok(formats.length >= 70 && formats.length <= 95, `Unexpected count: ${formats.length}`);
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(formats.filter((f) => f.sourceSheet === "SOCIAL COPY").length, 0);
    assert.equal(formats.filter((f) => f.width > 0 && f.width <= 30 && f.height <= 30).length, 0);
    assert.equal(formats.filter((f) => /Om ni har fler/i.test(f.formatName)).length, 0);
    assert.ok((res.plan.deliveryNotes?.length ?? 0) >= 1, "KlaraTand should extract local deliveryNotes");
  });

  check("Mediaplan golden: Swish", () => {
    const res = parseLocalFile("Materialspecifikation - A_terkom mandebetalningar-Swish-Ver 2.xlsx");
    const formats = res.plan.formats;
    assert.ok(formats.length >= 70 && formats.length <= 95, `Unexpected count: ${formats.length}`);
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(formats.filter((f) => f.sourceSheet === "SOCIAL COPY").length, 0);
    assert.equal(formats.filter((f) => f.width > 0 && f.width <= 30 && f.height <= 30).length, 0);
  });

  check("Mediaplan golden: Spec. SoMe & Programatic.xlsx", () => {
    const res = parseLocalFile("Spec. SoMe & Programatic.xlsx");
    const formats = res.plan.formats;
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(formats.length, 60, `Expected 60 exact data rows, got ${formats.length}`);
    assert.equal(
      tryBuildFastSingleTableLayout(res.sanitized),
      null,
      "Stacked sub-table sheet must not take single-table fast path"
    );
  });

  check("Mediaplan golden: Materialspec_X.numbers", () => {
    const res = parseLocalFile("Materialspec_X.numbers");
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(res.plan.formats.filter((f) => f.formatName === "FORMAT").length, 0);
    assert.equal(
      res.plan.formats.filter((f) => f.sourceSheet === "Digitala Medier").length,
      7,
      "Digitala Medier multi-format cells should expand to 7 deliverables"
    );
    const omni = res.plan.formats.find((f) => /Fullscreen scroll/i.test(f.formatName));
    assert.ok(omni && omni.width === 640 && omni.height === 1136 && omni.unit === "px", "Omni mobile scroll must resolve to 640x1136 px");
    assert.ok((res.plan.deliveryNotes?.length ?? 0) >= 1);
  });

  check("Mediaplan golden: ScanBygg 18000x9000 mm Storvepa OOH", () => {
    const scan = parseLocalFile(
      "Spec-mockups/Materialspec_ScanBygg_Entreprenad_Print_Fackpress2027_INGEN_VIDEO_AUDIO.xlsx"
    );
    assert.equal(scan.plan.parseReport?.warningCount, 0);
    const vepa = scan.plan.formats.find((f) => /Storvepa/i.test(f.formatName));
    assert.ok(
      vepa && vepa.width === 18000 && vepa.height === 9000 && vepa.unit === "mm" && vepa.categoryTag === "OOH",
      "Storvepa should parse 18000x9000 mm as printed OOH"
    );
  });

  check("Mediaplan golden: NordicCraft & BergStrom local deliveryNotes", () => {
    const nordic = parseLocalFile(
      "Spec-mockups/Materialspec_NordicCraft_Destilleri_Varkampanj_Print_OOH_INGEN_AUDIO.xlsx"
    );
    assert.equal(
      nordic.plan.formats.filter((f) => /ALKOHOLLAGSTIFTNING|OBSERVERA/i.test(f.formatName)).length,
      0
    );
    assert.equal(nordic.plan.parseReport?.warningCount, 0);
    assert.ok((nordic.plan.deliveryNotes?.length ?? 0) >= 1);

    const berg = parseLocalFile(
      "Spec-mockups/Medieplan_Materialspec_BergStrom_Advokat_Tidningar_Print2027.xlsx"
    );
    assert.equal(berg.plan.parseReport?.warningCount, 0);
    assert.ok((berg.plan.deliveryNotes?.length ?? 0) >= 1);
  });

  check("Mediaplan golden: CDON", () => {
    const res = parseLocalFile("CDON_Medieplan_H2_2026_Materialspec 2.xlsx");
    assert.ok((res.plan.parseReport?.enrichedCount ?? 0) >= 16);
    assert.ok(res.plan.formats.filter((f) => Boolean(f.bookingNumber)).length >= 10);
  });

  check("Mediaplan golden: Kaffebaren CSV & fast layout", () => {
    const res = parseLocalFile("Spec-mockups/Medieplan_Kaffebaren_Print_OOH_SoMe.csv");
    assert.equal(res.plan.formats.length, 5);
    assert.equal(res.plan.parseReport?.enrichedCount, 5);
    assert.equal(res.plan.parseReport?.warningCount, 0);
    assert.equal(res.plan.formats.filter((f) => Boolean(f.bookingNumber)).length, 5);
    const fastLayout = tryBuildFastSingleTableLayout(res.sanitized);
    assert.ok(fastLayout && fastLayout.fastPathUsed && fastLayout.blocks.length === 1);
  });

  check("Mediaplan golden: Fjallbrygg skips single-table fast layout", () => {
    const res = parseLocalFile(
      "Spec-mockups/Materialspecifikation - Fjallbrygg Vinterkampanj 2026-2027 revB.xlsx"
    );
    assert.equal(tryBuildFastSingleTableLayout(res.sanitized), null);
  });
}

// 7. Pasted TSV plan parsing
check("Pasted TSV parser strips Netto SEK and keeps booking #", () => {
  const tsv = [
    "Publicist\tFormat\tMått (BxH)\tBokningsnummer\tNetto SEK\tDeadline",
    "Dagens Nyheter\tHelsida\t248x372 mm\tDN-771\t52000\t2027-03-01",
    "Meta\tStory\t1080x1920 px\tMETA-2\t19000\t2027-03-02",
  ].join("\n");
  const parsed = parseMediaPlanTextLocal(tsv, "Pasted Test");
  assert.equal(parsed.plan.formats.length, 2);
  assert.equal(parsed.plan.formats[0].bookingNumber, "DN-771");
  assert.ok(!serializeSanitizedForAI(parsed.sanitized).includes("52000"));
});

// 8. Creative set extraction & smart grouping
check("Creative set grouping extracts variants safely without breaking hyphenated formats", () => {
  assert.deepEqual(extractCreativeParts("Kreativ 3 - 320x320"), {
    creativeName: "Kreativ 3",
    variantName: "320x320",
  });
  assert.deepEqual(extractCreativeParts("Kreativ 3- 320x480"), {
    creativeName: "Kreativ 3",
    variantName: "320x480",
  });
  assert.equal(extractCreativeParts("Helsida 6-spalt (248×372)"), null);
  assert.equal(extractCreativeParts("Adnami High-Impact"), null);

  const sampleFormats = [
    { id: "1", formatName: "Kreativ 3 - 320x320", publisher: "Programmatic", categoryTag: "Display", sectionCategory: "Digital Display & High-Impact", width: 320, height: 320, unit: "px", bleedMm: 0, dimensions: "320 × 320 px", widthRatio: 1, heightRatio: 1, ratioLabel: "1:1", deadline: "6 Mar", deadlineIso: "2027-03-06", safeZone: "", fileType: "PNG", specsLabel: "", specsUrl: "" },
    { id: "2", formatName: "Kreativ 3- 320x480", publisher: "Programmatic", categoryTag: "Display", sectionCategory: "Digital Display & High-Impact", width: 320, height: 480, unit: "px", bleedMm: 0, dimensions: "320 × 480 px", widthRatio: 2, heightRatio: 3, ratioLabel: "2:3", deadline: "5 Mar", deadlineIso: "2027-03-05", safeZone: "", fileType: "PNG", specsLabel: "", specsUrl: "" },
    { id: "3", formatName: "FriScanning - 320x320", publisher: "Programmatic", categoryTag: "Display", sectionCategory: "Digital Display & High-Impact", width: 320, height: 320, unit: "px", bleedMm: 0, dimensions: "320 × 320 px", widthRatio: 1, heightRatio: 1, ratioLabel: "1:1", deadline: "6 Mar", deadlineIso: "2027-03-06", safeZone: "", fileType: "PNG", specsLabel: "", specsUrl: "" },
    { id: "4", formatName: "FriScanning - 980x240", publisher: "Programmatic", categoryTag: "Display", sectionCategory: "Digital Display & High-Impact", width: 980, height: 240, unit: "px", bleedMm: 0, dimensions: "980 × 240 px", widthRatio: 4, heightRatio: 1, ratioLabel: "4:1", deadline: "7 Mar", deadlineIso: "2027-03-07", safeZone: "", fileType: "PNG", specsLabel: "", specsUrl: "" },
    { id: "5", formatName: "Eurosize Klassisk", publisher: "Bauer Media Outdoor", categoryTag: "OOH", sectionCategory: "Out of Home (OOH)", width: 1185, height: 1750, unit: "mm", bleedMm: 5, dimensions: "1185 × 1750 mm", widthRatio: 1, heightRatio: 1.48, ratioLabel: "1:1.48", deadline: "6 Mar", deadlineIso: "2027-03-06", safeZone: "", fileType: "PDF", specsLabel: "", specsUrl: "" },
  ];

  const grouped = groupFormatsByCreative(sampleFormats);
  assert.equal(grouped.creativeGroups.length, 2);
  assert.equal(grouped.creativeGroups[0].creativeName, "Kreativ 3");
  assert.equal(grouped.creativeGroups[0].items.length, 2);
  assert.equal(grouped.creativeGroups[0].earliestDeadline, "5 Mar");
  assert.equal(grouped.creativeGroups[1].creativeName, "FriScanning");
  assert.equal(grouped.standalone.length, 1);
  assert.equal(grouped.standalone[0].id, "5");
  assert.equal(getFormatVariantLabel(sampleFormats[1], "Kreativ 3"), "320x480");
});

// 9. Brand & design system invariants across src/
check("Brand & design system invariants across src/", () => {
  const srcDir = path.join(process.cwd(), "src");
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|css)$/.test(entry.name)) files.push(full);
    }
  };
  walk(srcDir);

  for (const file of files) {
    const rel = path.relative(process.cwd(), file);
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!/briefd/i.test(content), `Legacy "briefd" found in ${rel}`);
    assert.ok(!/#FFFE7D/i.test(content), `Legacy hex #FFFE7D found in ${rel}`);
    assert.ok(!/#95886D/i.test(content), `Legacy hex #95886D found in ${rel}`);

    if (file.endsWith(".ts") || file.endsWith(".tsx")) {
      assert.ok(!/\buppercase\b/.test(content), `Disallowed "uppercase" class in ${rel}`);
      assert.ok(
        !/\b(?:shadow-(?:2xs|xs|sm|md|lg|xl|2xl|inner)|drop-shadow-)/.test(content),
        `Disallowed shadow class in ${rel}`
      );
      assert.ok(
        !/(?:hover:|group-hover:)-?(?:scale|translate)-/.test(content),
        `Disallowed hover scale/translate class in ${rel}`
      );
      assert.ok(!/\bfont-mono\b/.test(content), `Disallowed "font-mono" class in ${rel}`);
      assert.ok(
        !/text-\[(?:8|9|9\.5|10\.5|11\.5|12\.5|15|17|22|26|28|36)px\]/.test(content),
        `Disallowed arbitrary pixel font size in ${rel}`
      );
    }
  }
});

console.log(`\nAll ${passed} pipeline verification checks passed.`);
