import { MediaFormatItem, MediaPlanDocument, groupFormatsBySize } from "@/types/mediaPlan";
import { buildZip, ZipEntryInput } from "@/lib/plan/zipBuilder";
import { idmlTemplateSpec } from "@/lib/plan/formatHelpers";

const MM_TO_PT = 72 / 25.4;

function mmToPt(mm: number): string {
  return (mm * MM_TO_PT).toFixed(4);
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function slugifySegment(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40);
}

export function isIdmlEligible(format: MediaFormatItem): boolean {
  return format.unit === "mm" && format.width > 0 && format.height > 0;
}

export function isDigitalArtboardEligible(format: MediaFormatItem): boolean {
  return (
    format.unit === "px" &&
    format.width > 0 &&
    format.height > 0 &&
    format.categoryTag !== "Audio"
  );
}

export function buildIdmlFilename(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string },
  index?: number
): string {
  const spec = idmlTemplateSpec(format);
  const scaleSuffix = spec && spec.scaleDenominator > 1 ? `_1to${spec.scaleDenominator}` : "";
  const parts = [
    meta?.clientName ? slugifySegment(meta.clientName) : "",
    slugifySegment(format.publisher),
    slugifySegment(format.formatName),
    `${Math.round(format.width)}x${Math.round(format.height)}mm${scaleSuffix}`,
  ].filter(Boolean);

  const prefix = typeof index === "number" ? `${String(index + 1).padStart(2, "0")}_` : "";
  return `${prefix}${parts.join("_") || "Finali_Template"}.idml`;
}

function triggerBinaryDownload(bytes: Uint8Array, filename: string, mimeType: string): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function buildIdmlBytes(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string }
): Uint8Array {
  // Single source of truth for template geometry, shared with the UI that
  // shows "what the .idml contains" before download.
  const spec = idmlTemplateSpec({
    ...format,
    width: format.width || 210,
    height: format.height || 297,
  });
  const widthMm = spec?.widthMm ?? 210;
  const heightMm = spec?.heightMm ?? 297;
  const bleedMm = spec?.bleedMm ?? 0;
  const marginMm = spec?.safeMm ?? 0;
  const docWidthMm = spec?.docWidthMm ?? widthMm;
  const docHeightMm = spec?.docHeightMm ?? heightMm;
  const docBleedMm = spec?.docBleedMm ?? bleedMm;
  const docMarginMm = spec?.docSafeMm ?? marginMm;
  const scaleDenominator = spec?.scaleDenominator ?? 1;

  const wPtNum = docWidthMm * MM_TO_PT;
  const hPtNum = docHeightMm * MM_TO_PT;
  const bleedPtNum = docBleedMm * MM_TO_PT;
  const marginPtNum = docMarginMm * MM_TO_PT;

  const wPt = wPtNum.toFixed(4);
  const hPt = hPtNum.toFixed(4);
  const bleedPt = bleedPtNum.toFixed(4);
  const marginPt = marginPtNum.toFixed(4);

  const halfW = (-wPtNum / 2).toFixed(4);
  const halfH = (-hPtNum / 2).toFixed(4);

  const guideTop = marginPtNum.toFixed(4);
  const guideLeft = marginPtNum.toFixed(4);
  const guideBottom = Math.max(marginPtNum + 1, hPtNum - marginPtNum).toFixed(4);
  const guideRight = Math.max(marginPtNum + 1, wPtNum - marginPtNum).toFixed(4);

  const frameTop = (-(bleedPtNum + 108)).toFixed(4);
  const frameBottom = (-(bleedPtNum + 16)).toFixed(4);
  const frameRight = Math.max(260, Math.min(wPtNum, 680)).toFixed(4);

  const refParts = [
    format.bookingNumber ? `Booking: ${format.bookingNumber}` : "",
    format.deliveryCode ? `Delivery code: ${format.deliveryCode}` : "",
  ].filter(Boolean);

  const specLines = [
    `${meta?.clientName ? `${meta.clientName} -- ` : ""}${format.publisher} · ${format.formatName}`,
    `Size: ${format.dimensions}  |  Bleed: ${bleedMm} mm  |  Safe margin: ${marginMm} mm`,
    ...(scaleDenominator > 1
      ? [
          `SCALE 1:${scaleDenominator} -- Full print size: ${widthMm} × ${heightMm} mm | Document: ${docWidthMm} × ${docHeightMm} mm (+${docBleedMm} mm bleed at 1:${scaleDenominator}) | Min 1000--1500 ppi effective`,
        ]
      : [
          `Document: ${widthMm} × ${heightMm} mm page${bleedMm > 0 ? `, ${Math.round((widthMm + bleedMm * 2) * 10) / 10} × ${Math.round((heightMm + bleedMm * 2) * 10) / 10} mm incl. bleed` : ", no bleed"}`,
        ]),
    `File: ${format.fileType}${format.colorProfile ? `  |  Color: ${format.colorProfile}` : ""}  |  Deadline: ${format.deadline}${format.deadlineTime ? ` ${format.deadlineTime}` : ""}`,
    ...(refParts.length > 0 ? [refParts.join("  |  ")] : []),
    `Safe zone: ${format.safeZone}`,
    `Prepared with Finali Plan (finali.ai/plan)`,
  ];

  const containerXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="designmap.xml" media-type="text/xml"/>
  </rootfiles>
</container>
`;

  const designmapXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<?aid style="50" type="document" readerVersion="6.0" featureSet="257" product="19.0(32)" ?>
<Document xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0" Self="d" StoryList="u300" Name="${escapeXml(format.formatName)}" ZeroPoint="0 0" ActiveLayer="u10">
  <idPkg:Graphic src="Resources/Graphic.xml"/>
  <idPkg:Fonts src="Resources/Fonts.xml"/>
  <idPkg:Styles src="Resources/Styles.xml"/>
  <idPkg:Preferences src="Resources/Preferences.xml"/>
  <idPkg:Tags src="XML/Tags.xml"/>
  <Layer Self="u10" Name="Artwork" Visible="true" Locked="false" IgnoreWrap="false" ShowGuides="true" LockGuides="false" UI="true" Expendable="true" Printable="true">
    <Properties>
      <LayerColor type="enumeration">LightBlue</LayerColor>
    </Properties>
  </Layer>
  <Layer Self="u11" Name="Finali Spec Guide" Visible="true" Locked="true" IgnoreWrap="true" ShowGuides="true" LockGuides="true" UI="true" Expendable="true" Printable="false">
    <Properties>
      <LayerColor type="enumeration">Magenta</LayerColor>
    </Properties>
  </Layer>
  <idPkg:MasterSpread src="MasterSpreads/MasterSpread_u100.xml"/>
  <idPkg:Spread src="Spreads/Spread_u200.xml"/>
  <idPkg:BackingStory src="XML/BackingStory.xml"/>
  <idPkg:Story src="Stories/Story_u300.xml"/>
</Document>
`;

  const graphicXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Graphic xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <Color Self="Color/Black" Model="Process" Space="CMYK" ColorValue="0 0 0 100" ColorOverride="Specialblack" Name="Black" ColorEditable="false" ColorRemovable="false"/>
  <Color Self="Color/Paper" Model="Process" Space="CMYK" ColorValue="0 0 0 0" ColorOverride="Specialpaper" Name="Paper" ColorEditable="true" ColorRemovable="false"/>
  <Color Self="Color/Registration" Model="Registration" Space="CMYK" ColorValue="100 100 100 100" ColorOverride="Specialregistration" Name="Registration" ColorEditable="false" ColorRemovable="false"/>
  <Color Self="Color/FinaliGuide" Model="Process" Space="CMYK" ColorValue="60 0 0 0" Name="Finali Guide Cyan" ColorEditable="true" ColorRemovable="true"/>
  <Swatch Self="Swatch/None" Name="None" ColorEditable="false" ColorRemovable="false"/>
</idPkg:Graphic>
`;

  const fontsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Fonts xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <FontFamily Self="di_FontFamily_Helvetica" Name="Helvetica">
    <Font Self="di_Font_Helvetica" FontFamily="Helvetica" Name="Helvetica Regular" PostScriptName="Helvetica" Status="Installed" FontStyleName="Regular" FontType="TrueType"/>
  </FontFamily>
</idPkg:Fonts>
`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Styles xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <RootCharacterStyleGroup Self="u_rcsg">
    <CharacterStyle Self="CharacterStyle/$ID/[No character style]" Name="$ID/[No character style]"/>
  </RootCharacterStyleGroup>
  <RootParagraphStyleGroup Self="u_rpsg">
    <ParagraphStyle Self="ParagraphStyle/$ID/[No paragraph style]" Name="$ID/[No paragraph style]" PointSize="9" Leading="12" FillColor="Color/Black">
      <Properties>
        <AppliedFont type="string">Helvetica</AppliedFont>
      </Properties>
    </ParagraphStyle>
    <ParagraphStyle Self="ParagraphStyle/$ID/NormalParagraphStyle" Name="$ID/NormalParagraphStyle" PointSize="9" Leading="12" FillColor="Color/Black">
      <Properties>
        <AppliedFont type="string">Helvetica</AppliedFont>
      </Properties>
    </ParagraphStyle>
  </RootParagraphStyleGroup>
  <RootObjectStyleGroup Self="u_rosg">
    <ObjectStyle Self="ObjectStyle/$ID/[None]" Name="$ID/[None]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0"/>
    <ObjectStyle Self="ObjectStyle/$ID/[Normal Graphics Frame]" Name="$ID/[Normal Graphics Frame]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0"/>
    <ObjectStyle Self="ObjectStyle/$ID/[Normal Text Frame]" Name="$ID/[Normal Text Frame]" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0"/>
  </RootObjectStyleGroup>
</idPkg:Styles>
`;

  const preferencesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Preferences xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <DocumentPreference PageHeight="${hPt}" PageWidth="${wPt}" FacingPages="false" PagesPerDocument="1" StartPageNumber="1" Intent="PrintIntent" ColumnDirection="Horizontal" DocumentBleedTopOffset="${bleedPt}" DocumentBleedBottomOffset="${bleedPt}" DocumentBleedInsideOrLeftOffset="${bleedPt}" DocumentBleedOutsideOrRightOffset="${bleedPt}" DocumentBleedUniformSize="true" AllowPageShuffle="true" OverprintBlack="true" PageBinding="LeftToRight"/>
  <MarginPreference ColumnCount="1" ColumnGutter="12" Top="${marginPt}" Bottom="${marginPt}" Left="${marginPt}" Right="${marginPt}"/>
  <ViewPreference HorizontalMeasurementUnits="Millimeters" VerticalMeasurementUnits="Millimeters" RulerOrigin="PageOrigin" ShowRulers="true" ShowFrameEdges="true"/>
</idPkg:Preferences>
`;

  const tagsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Tags xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <XMLTag Self="XMLTag/Root" Name="Root"/>
</idPkg:Tags>
`;

  const backingStoryXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:BackingStory xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <XmlStory Self="u_backing" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="$ID/">
    <StoryPreference OpticalMarginAlignment="false" OpticalMarginSize="12"/>
    <XMLElement Self="di_root" MarkupTag="XMLTag/Root"/>
  </XmlStory>
</idPkg:BackingStory>
`;

  const masterSpreadXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:MasterSpread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <MasterSpread Self="u100" Name="A-Master" NamePrefix="A" BaseName="Master" ShowMasterItems="true" PageCount="1">
    <Page Self="u101" Name="A" GeometricBounds="0 0 ${hPt} ${wPt}" ItemTransform="1 0 0 1 ${halfW} ${halfH}" LayoutRule="Off" OptionalPage="false">
      <MarginPreference ColumnCount="1" ColumnGutter="12" Top="${marginPt}" Bottom="${marginPt}" Left="${marginPt}" Right="${marginPt}"/>
    </Page>
  </MasterSpread>
</idPkg:MasterSpread>
`;

  const spreadXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Spread xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <Spread Self="u200" FlattenerOverride="Default" AllowPageShuffle="true" ItemTransform="1 0 0 1 0 0" PageCount="1" BindingLocation="0" PageTransitionType="None">
    <Page Self="u201" AppliedAlternateLayout="n" LayoutRule="Off" OptionalPage="false" GeometricBounds="0 0 ${hPt} ${wPt}" ItemTransform="1 0 0 1 ${halfW} ${halfH}" Name="1" AppliedTrapPreset="TrapPreset/$ID/kDefaultTrapStyleName" AppliedMaster="u100">
      <MarginPreference ColumnCount="1" ColumnGutter="12" Top="${marginPt}" Bottom="${marginPt}" Left="${marginPt}" Right="${marginPt}"/>
    </Page>
    <Rectangle Self="u210" ContentType="Unassigned" ItemLayer="u11" Locked="true" Nonprinting="true" FillColor="Swatch/None" StrokeColor="Color/FinaliGuide" StrokeWeight="0.5" AppliedObjectStyle="ObjectStyle/$ID/[None]" ItemTransform="1 0 0 1 ${halfW} ${halfH}">
      <Properties>
        <PathGeometry>
          <GeometryPathType PathOpen="false">
            <PathPointArray>
              <PathPointType Anchor="${guideLeft} ${guideTop}" LeftDirection="${guideLeft} ${guideTop}" RightDirection="${guideLeft} ${guideTop}"/>
              <PathPointType Anchor="${guideRight} ${guideTop}" LeftDirection="${guideRight} ${guideTop}" RightDirection="${guideRight} ${guideTop}"/>
              <PathPointType Anchor="${guideRight} ${guideBottom}" LeftDirection="${guideRight} ${guideBottom}" RightDirection="${guideRight} ${guideBottom}"/>
              <PathPointType Anchor="${guideLeft} ${guideBottom}" LeftDirection="${guideLeft} ${guideBottom}" RightDirection="${guideLeft} ${guideBottom}"/>
            </PathPointArray>
          </GeometryPathType>
        </PathGeometry>
      </Properties>
    </Rectangle>
    <TextFrame Self="u211" ParentStory="u300" ContentType="TextType" ItemLayer="u11" Locked="true" Nonprinting="true" FillColor="Swatch/None" StrokeColor="Swatch/None" StrokeWeight="0" AppliedObjectStyle="ObjectStyle/$ID/[Normal Text Frame]" ItemTransform="1 0 0 1 ${halfW} ${halfH}">
      <Properties>
        <PathGeometry>
          <GeometryPathType PathOpen="false">
            <PathPointArray>
              <PathPointType Anchor="0 ${frameTop}" LeftDirection="0 ${frameTop}" RightDirection="0 ${frameTop}"/>
              <PathPointType Anchor="${frameRight} ${frameTop}" LeftDirection="${frameRight} ${frameTop}" RightDirection="${frameRight} ${frameTop}"/>
              <PathPointType Anchor="${frameRight} ${frameBottom}" LeftDirection="${frameRight} ${frameBottom}" RightDirection="${frameRight} ${frameBottom}"/>
              <PathPointType Anchor="0 ${frameBottom}" LeftDirection="0 ${frameBottom}" RightDirection="0 ${frameBottom}"/>
            </PathPointArray>
          </GeometryPathType>
        </PathGeometry>
      </Properties>
      <TextFramePreference TextColumnCount="1" TextColumnGutter="12"/>
    </TextFrame>
  </Spread>
</idPkg:Spread>
`;

  const storyContentXml = specLines
    .map(
      (line, idx) =>
        `    <ParagraphStyleRange AppliedParagraphStyle="ParagraphStyle/$ID/NormalParagraphStyle">\n` +
        `      <CharacterStyleRange AppliedCharacterStyle="CharacterStyle/$ID/[No character style]"${idx === 0 ? ' FontStyle="Bold"' : ""}>\n` +
        `        <Content>${escapeXml(line)}</Content>${idx < specLines.length - 1 ? "<Br/>" : ""}\n` +
        `      </CharacterStyleRange>\n` +
        `    </ParagraphStyleRange>`
    )
    .join("\n");

  const storyXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<idPkg:Story xmlns:idPkg="http://ns.adobe.com/AdobeInDesign/idml/1.0/packaging" DOMVersion="19.0">
  <Story Self="u300" AppliedTOCStyle="n" TrackChanges="false" StoryTitle="Finali Spec Guide">
    <StoryPreference OpticalMarginAlignment="false" OpticalMarginSize="12" FrameOrientation="Horizontal"/>
${storyContentXml}
  </Story>
</idPkg:Story>
`;

  // IMPORTANT: mimetype MUST be the very first entry, uncompressed, no trailing newline
  const entries: ZipEntryInput[] = [
    { name: "mimetype", data: "application/vnd.adobe.indesign-idml-package" },
    { name: "META-INF/container.xml", data: containerXml },
    { name: "designmap.xml", data: designmapXml },
    { name: "Resources/Graphic.xml", data: graphicXml },
    { name: "Resources/Fonts.xml", data: fontsXml },
    { name: "Resources/Styles.xml", data: stylesXml },
    { name: "Resources/Preferences.xml", data: preferencesXml },
    { name: "XML/Tags.xml", data: tagsXml },
    { name: "XML/BackingStory.xml", data: backingStoryXml },
    { name: "MasterSpreads/MasterSpread_u100.xml", data: masterSpreadXml },
    { name: "Spreads/Spread_u200.xml", data: spreadXml },
    { name: "Stories/Story_u300.xml", data: storyXml },
  ];

  // Ensure unused helper warning never occurs
  void mmToPt;

  return buildZip(entries);
}

export function downloadFormatIdml(
  format: MediaFormatItem,
  meta?: { clientName?: string; campaignName?: string }
): void {
  if (!isIdmlEligible(format)) return;
  const bytes = buildIdmlBytes(format, meta);
  const filename = buildIdmlFilename(format, meta);
  triggerBinaryDownload(bytes, filename, "application/vnd.adobe.indesign-idml-package");
}

export function downloadAllIdmlZip(plan: MediaPlanDocument): number {
  const eligible = plan.formats.filter(isIdmlEligible);
  if (eligible.length === 0) return 0;

  const uniqueGroups = groupFormatsBySize(eligible);
  const meta = { clientName: plan.clientName, campaignName: plan.campaignName };
  const usedNames = new Set<string>();
  const entries: ZipEntryInput[] = [];

  uniqueGroups.forEach((group, idx) => {
    const fmt = group.master;
    let filename = buildIdmlFilename(fmt, meta, idx);
    if (usedNames.has(filename)) {
      filename = filename.replace(/\.idml$/, `_${idx + 1}.idml`);
    }
    usedNames.add(filename);
    entries.push({
      name: filename,
      data: buildIdmlBytes(fmt, meta),
    });
  });

  const readmeLines = [
    `${plan.clientName} -- ${plan.campaignName}`,
    `Generated with Finali Plan (finali.ai/plan)`,
    `Unique InDesign templates: ${uniqueGroups.length} (covering ${eligible.length} print/OOH placements)`,
    "",
    ...uniqueGroups.map((group, i) => {
      const f = group.master;
      const spec = idmlTemplateSpec(f);
      const scaleNote =
        spec && spec.scaleDenominator > 1
          ? ` | Scale 1:${spec.scaleDenominator} (${spec.docWidthMm}×${spec.docHeightMm} mm doc)`
          : "";
      const placements = group.items
        .map((item) => {
          const ref = item.bookingNumber ? ` [${item.bookingNumber}]` : "";
          return `${item.publisher} · ${item.formatName}${ref} (${item.deadline})`;
        })
        .join("; ");
      return `${String(i + 1).padStart(2, "0")}. ${f.dimensions} (+${f.bleedMm} mm bleed${scaleNote}) · ${group.items.length}× -> ${placements}`;
    }),
  ];

  entries.push({
    name: "README.txt",
    data: readmeLines.join("\n"),
  });

  const zipBytes = buildZip(entries);
  const slug =
    [slugifySegment(plan.clientName), slugifySegment(plan.campaignName)]
      .filter(Boolean)
      .join("_") || "Finali_Plan";
  triggerBinaryDownload(zipBytes, `${slug}_InDesign_Templates.zip`, "application/zip");
  return uniqueGroups.length;
}

export function buildDigitalSvgBytes(
  format: MediaFormatItem,
  index?: number
): { bytes: Uint8Array; filename: string } {
  const w = Math.round(format.width);
  const h = Math.round(format.height);
  const isVertical916 = format.ratioLabel === "9:16";
  const pubLower = format.publisher.toLowerCase();

  let safeRectMarkup = "";
  if (isVertical916) {
    const topPx = pubLower.includes("tiktok") ? 150 : pubLower.includes("snap") ? 150 : 250;
    const bottomPx = pubLower.includes("tiktok") ? 420 : pubLower.includes("snap") ? 280 : 400;
    const rightPx = pubLower.includes("tiktok") ? 120 : 50;
    const leftPx = 50;
    const safeW = Math.max(40, w - leftPx - rightPx);
    const safeH = Math.max(40, h - topPx - bottomPx);
    safeRectMarkup = `    <rect id="UI_Safe_Zone" x="${leftPx}" y="${topPx}" width="${safeW}" height="${safeH}" fill="none" stroke="#173537" stroke-width="2" stroke-dasharray="12 8" />`;
  } else {
    const pad = Math.max(20, Math.round(Math.min(w, h) * 0.05));
    safeRectMarkup = `    <rect id="Safe_Margin" x="${pad}" y="${pad}" width="${Math.max(10, w - pad * 2)}" height="${Math.max(10, h - pad * 2)}" fill="none" stroke="#520037" stroke-width="1.5" stroke-dasharray="8 6" />`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <!-- ${escapeXml(format.publisher)} · ${escapeXml(format.formatName)} (${w} x ${h} px) -->
  <!-- Safe zone: ${escapeXml(format.safeZone)} -->
  <!-- Generated with Finali Plan (finali.ai/plan) -->
  <g id="Artwork">
    <rect id="Canvas_Background" x="0" y="0" width="${w}" height="${h}" fill="#FFFFFF" />
  </g>
  <g id="Safe_Zone_Guide">
${safeRectMarkup}
  </g>
</svg>
`;

  const prefix = typeof index === "number" ? `${String(index + 1).padStart(2, "0")}_` : "";
  const filename = `${prefix}${slugifySegment(format.publisher)}_${slugifySegment(format.formatName)}_${w}x${h}px.svg`;
  return {
    bytes: new TextEncoder().encode(svg),
    filename,
  };
}

export function downloadDigitalSvgArtboard(format: MediaFormatItem): void {
  if (!isDigitalArtboardEligible(format)) return;
  const { bytes, filename } = buildDigitalSvgBytes(format);
  triggerBinaryDownload(bytes, filename, "image/svg+xml");
}

export function downloadAllDigitalSvgZip(plan: MediaPlanDocument): number {
  const eligible = plan.formats.filter(isDigitalArtboardEligible);
  if (eligible.length === 0) return 0;

  const uniqueGroups = groupFormatsBySize(eligible);
  const usedNames = new Set<string>();
  const entries: ZipEntryInput[] = [];

  uniqueGroups.forEach((group, idx) => {
    const { bytes, filename: rawName } = buildDigitalSvgBytes(group.master, idx);
    let filename = rawName;
    if (usedNames.has(filename)) {
      filename = filename.replace(/\.svg$/, `_${idx + 1}.svg`);
    }
    usedNames.add(filename);
    entries.push({ name: filename, data: bytes });
  });

  const readmeLines = [
    `${plan.clientName} -- ${plan.campaignName}`,
    `Generated with Finali Plan (finali.ai/plan)`,
    `Unique digital SVG artboards: ${uniqueGroups.length} (covering ${eligible.length} digital placements)`,
    "",
    ...uniqueGroups.map((group, i) => {
      const f = group.master;
      const placements = group.items
        .map((item) => `${item.publisher} · ${item.formatName} (${item.deadline})`)
        .join("; ");
      return `${String(i + 1).padStart(2, "0")}. ${f.dimensions} (${f.ratioLabel}) · ${f.safeZone} · ${group.items.length}× -> ${placements}`;
    }),
  ];

  entries.push({ name: "README.txt", data: readmeLines.join("\n") });

  const zipBytes = buildZip(entries);
  const slug =
    [slugifySegment(plan.clientName), slugifySegment(plan.campaignName)]
      .filter(Boolean)
      .join("_") || "Finali_Plan";
  triggerBinaryDownload(zipBytes, `${slug}_Digital_Artboards.zip`, "application/zip");
  return uniqueGroups.length;
}
