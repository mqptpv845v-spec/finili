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
  buildFinaliCheckHref,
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
const { SAMPLE_CAMPAIGN_PLAN } = require("@/lib/plan/sampleCampaign");
const { computePlanCacheKey } = require("@/lib/plan/agents/orchestrator");
const { tryBuildFastSingleTableLayout } = require("@/lib/plan/agents/layoutAgent");
const {
  parsePdfPageBoxesMm,
  evaluateLocalPreflight,
} = require("@/lib/check/localPreflight");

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

// 5. Campaign brief, deterministic cache key, filenames & Finali Check bridge
check("Campaign brief, cache key, delivery filenames, and Finali Check href", () => {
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

  const checkHref = buildFinaliCheckHref(billboard, {
    clientName: SAMPLE_CAMPAIGN_PLAN.clientName,
  });
  assert.ok(checkHref.startsWith("/products/check?"));
  assert.ok(checkHref.includes("w=4000") && checkHref.includes("h=2000") && checkHref.includes("bleed="));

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

// 7. Pasted TSV plan parsing & Local Finali Check preflight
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

check("Local Finali Check PDF boxes & image evaluation", () => {
  const mmToPt = (mm) => ((mm * 72) / 25.4).toFixed(2);
  const makePdf = (trimW, trimH, bleedEachSide) => {
    const mediaW = trimW + bleedEachSide * 2;
    const mediaH = trimH + bleedEachSide * 2;
    const src = `%PDF-1.4\n1 0 obj << /Type /Page /MediaBox [0 0 ${mmToPt(mediaW)} ${mmToPt(mediaH)}] /TrimBox [${mmToPt(bleedEachSide)} ${mmToPt(bleedEachSide)} ${mmToPt(bleedEachSide + trimW)} ${mmToPt(bleedEachSide + trimH)}] >> endobj\n%%EOF`;
    return new TextEncoder().encode(src);
  };

  // Valid +3mm bleed PDF
  const goodPdf = parsePdfPageBoxesMm(makePdf(215, 280, 3));
  const goodRes = evaluateLocalPreflight(
    { fileName: "mag_215x280.pdf", fileSizeBytes: 240_000, mimeType: "application/pdf", pdf: goodPdf },
    { publisher: "Di Weekend", formatName: "Helsida", width: 215, height: 280, unit: "mm", bleedMm: 3 }
  );
  assert.equal(goodRes.verdict, "pass");

  // Missing bleed PDF
  const noBleedPdf = parsePdfPageBoxesMm(makePdf(215, 280, 0));
  const badRes = evaluateLocalPreflight(
    { fileName: "mag_no_bleed.pdf", fileSizeBytes: 240_000, mimeType: "application/pdf", pdf: noBleedPdf },
    { publisher: "Di Weekend", formatName: "Helsida", width: 215, height: 280, unit: "mm", bleedMm: 3 }
  );
  assert.equal(badRes.verdict, "fail");

  // 1:10 scaled Stortavla (400x200 mm trim, 401x201 mm media = 0.5 mm bleed at 1:10 -> 5 mm full scale)
  const scaledPdf = parsePdfPageBoxesMm(makePdf(400, 200, 0.5));
  const scaledRes = evaluateLocalPreflight(
    { fileName: "stortavla_1to10.pdf", fileSizeBytes: 800_000, mimeType: "application/pdf", pdf: scaledPdf },
    { publisher: "JCDecaux", formatName: "Stortavla", width: 4000, height: 2000, unit: "mm", bleedMm: 5 }
  );
  assert.equal(scaledRes.verdict, "pass");

  // Pixel image checks
  const okImg = evaluateLocalPreflight(
    { fileName: "story.jpg", fileSizeBytes: 120_000, mimeType: "image/jpeg", imageDims: { width: 1080, height: 1920 } },
    { formatName: "Meta Story", width: 1080, height: 1920, unit: "px" }
  );
  assert.equal(okImg.verdict, "pass");

  const wrongImg = evaluateLocalPreflight(
    { fileName: "square.jpg", fileSizeBytes: 120_000, mimeType: "image/jpeg", imageDims: { width: 1080, height: 1080 } },
    { formatName: "Meta Story", width: 1080, height: 1920, unit: "px" }
  );
  assert.equal(wrongImg.verdict, "fail");
});

console.log(`\nAll ${passed} pipeline verification checks passed.`);
