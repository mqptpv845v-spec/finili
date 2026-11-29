import {
  CategoryTag,
  DimensionUnit,
  FormatAnomaly,
  SectionCategory,
  formatDimensionsLabel,
} from "@/types/mediaPlan";

export interface PublisherSpec {
  id: string;
  publisher: string;
  publisherAliases: string[];
  formatName: string;
  formatAliases: string[];
  categoryTag: CategoryTag;
  sectionCategory: SectionCategory;
  width: number;
  height: number;
  unit: DimensionUnit;
  bleedMm: number;
  safeMarginMm: number;
  safeZone: string;
  fileType: string;
  colorProfile: string;
  specsLabel: string;
  specsUrl: string;
}

export const SPEC_DATABASE: PublisherSpec[] = [
  // =========================================================================
  // 1. SOCIAL MEDIA (SoMe)
  // =========================================================================
  {
    id: "meta-story-9-16",
    publisher: "Meta",
    publisherAliases: ["meta", "instagram", "ig", "facebook", "fb", "reels", "stories"],
    formatName: "Meta 9:16",
    formatAliases: ["9:16", "story", "stories", "reel", "reels", "vertical video"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1920,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "250 px top / 400 px bottom / 50 px sides",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
    specsLabel: "meta.com/guidelines",
    specsUrl: "https://www.facebook.com/business/ads-guide/update/instagram-story",
  },
  {
    id: "meta-feed-4-5",
    publisher: "Meta",
    publisherAliases: ["meta", "instagram", "ig", "facebook", "fb"],
    formatName: "Meta 4:5",
    formatAliases: ["4:5", "feed portrait", "portrait feed", "ig feed"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1350,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Keep key text centered inside 4:5 frame",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
    specsLabel: "meta.com/guidelines",
    specsUrl: "https://www.facebook.com/business/ads-guide/update/instagram-feed",
  },
  {
    id: "meta-square-1-1",
    publisher: "Meta",
    publisherAliases: ["meta", "instagram", "ig", "facebook", "fb"],
    formatName: "Meta 1:1",
    formatAliases: ["1:1", "square", "carousel", "kvadrat"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1080,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full canvas / 40 px edge margin",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
    specsLabel: "meta.com/guidelines",
    specsUrl: "https://www.facebook.com/business/ads-guide",
  },
  {
    id: "tiktok-9-16",
    publisher: "TikTok",
    publisherAliases: ["tiktok", "tik tok"],
    formatName: "TikTok 9:16",
    formatAliases: ["9:16", "in-feed", "topview", "spark", "story", "video"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1920,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "150 px top / 420 px bottom / 120 px right UI",
    fileType: "MP4, MOV (H.264), JPG",
    colorProfile: "sRGB",
    specsLabel: "ads.tiktok.com/specs",
    specsUrl: "https://ads.tiktok.com/help/article/tiktok-video-ad-specs",
  },
  {
    id: "snapchat-9-16",
    publisher: "Snapchat",
    publisherAliases: ["snapchat", "snap"],
    formatName: "Snapchat 9:16",
    formatAliases: ["9:16", "single image", "story", "snap ad", "video"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1920,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "150 px top / 280 px bottom UI safe zone",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
    specsLabel: "snapchat.com/guidelines",
    specsUrl: "https://forbusiness.snapchat.com/ad-specs",
  },
  {
    id: "linkedin-square-1-1",
    publisher: "LinkedIn",
    publisherAliases: ["linkedin", "linked in"],
    formatName: "LinkedIn 1:1",
    formatAliases: ["1:1", "square", "single image", "carousel"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1080,
    height: 1080,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full canvas / 40 px margin",
    fileType: "JPG, PNG, MP4",
    colorProfile: "sRGB",
    specsLabel: "linkedin.com/guidelines",
    specsUrl: "https://business.linkedin.com/marketing-solutions/ad-specs",
  },
  {
    id: "linkedin-landscape",
    publisher: "LinkedIn",
    publisherAliases: ["linkedin", "linked in"],
    formatName: "LinkedIn Landscape",
    formatAliases: ["1.91:1", "landscape", "sponsored content", "link ad"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1200,
    height: 627,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full canvas / 30 px edge margin",
    fileType: "JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "linkedin.com/guidelines",
    specsUrl: "https://business.linkedin.com/marketing-solutions/ad-specs",
  },
  {
    id: "youtube-16-9",
    publisher: "YouTube",
    publisherAliases: ["youtube", "yt", "google video"],
    formatName: "YouTube 16:9",
    formatAliases: ["16:9", "in-stream", "bumper", "video", "pre-roll"],
    categoryTag: "SoMe",
    sectionCategory: "Social Media (SoMe)",
    width: 1920,
    height: 1080,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Lower 120 px clear for skip & CTA overlays",
    fileType: "MP4, MOV (H.264)",
    colorProfile: "Rec.709 / sRGB",
    specsLabel: "support.google.com/youtube",
    specsUrl: "https://support.google.com/youtube/answer/2454017",
  },

  // =========================================================================
  // 2. DIGITAL DISPLAY & HIGH-IMPACT
  // =========================================================================
  {
    id: "desktop-panorama",
    publisher: "Schibsted / Bonnier",
    publisherAliases: ["schibsted", "aftonbladet", "svd", "bonnier", "dn", "di", "expressen", "stampen", "gp"],
    formatName: "Desktop Panorama",
    formatAliases: ["panorama", "toppbanner", "top banner", "980x240", "980×240"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 980,
    height: 240,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 200 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "schibstedforbusiness.se/specs",
    specsUrl: "https://schibstedforbusiness.se/annonsformat",
  },
  {
    id: "bonnier-widescreen",
    publisher: "Bonnier News",
    publisherAliases: ["bonnier", "dn", "dagens nyheter", "di", "dagens industri", "expressen"],
    formatName: "Desktop Widescreen",
    formatAliases: ["widescreen", "board", "stor panorama", "980x300", "980×300", "980x360"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 980,
    height: 300,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 250 KB",
    fileType: "HTML5, Video, JPG",
    colorProfile: "sRGB",
    specsLabel: "annons.bonniernews.se/board",
    specsUrl: "https://annons.bonniernews.se/specifikationer/",
  },
  {
    id: "mega-leaderboard",
    publisher: "Schibsted / Aftonbladet",
    publisherAliases: ["schibsted", "aftonbladet", "svd", "omni"],
    formatName: "Mega Leaderboard",
    formatAliases: ["mega leaderboard", "980x120", "980×120", "header banner"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 980,
    height: 120,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 150 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "schibstedforbusiness.se/specs",
    specsUrl: "https://schibstedforbusiness.se/annonsformat",
  },
  {
    id: "iab-leaderboard",
    publisher: "Programmatic / IAB",
    publisherAliases: ["iab", "programmatic", "google", "dv360", "adform"],
    formatName: "Leaderboard",
    formatAliases: ["leaderboard", "728x90", "728×90"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 728,
    height: 90,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 150 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "iab.com/specs",
    specsUrl: "https://www.iab.com/guidelines/iab-new-ad-portfolio/",
  },
  {
    id: "iab-billboard",
    publisher: "Programmatic / IAB",
    publisherAliases: ["iab", "programmatic", "google", "dv360", "adform"],
    formatName: "IAB Billboard",
    formatAliases: ["970x250", "970×250", "iab billboard", "digital billboard"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 970,
    height: 250,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 200 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "iab.com/specs",
    specsUrl: "https://www.iab.com/guidelines/iab-new-ad-portfolio/",
  },
  {
    id: "mpu-300x250",
    publisher: "Programmatic / IAB",
    publisherAliases: ["iab", "programmatic", "adform", "google", "dv360", "aller"],
    formatName: "Medium Rectangle (MPU)",
    formatAliases: ["mpu", "medium rectangle", "300x250", "300×250", "modul", "box"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 300,
    height: 250,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 150 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "adformhelp.com/specs",
    specsUrl: "https://adformhelp.com/specs",
  },
  {
    id: "half-page-skyscraper",
    publisher: "Aller Media / Bonnier",
    publisherAliases: ["aller", "bonnier", "schibsted", "programmatic", "iab"],
    formatName: "Half Page Skyscraper",
    formatAliases: ["skyscraper", "half page", "halvsida digital", "300x600", "300×600"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 300,
    height: 600,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 200 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "allermedia.se/specs",
    specsUrl: "https://allermedia.se/annonsera/annonsmaterial/",
  },
  {
    id: "sticky-mobile",
    publisher: "Bonnier / Programmatic",
    publisherAliases: ["bonnier", "programmatic", "schibsted", "adform"],
    formatName: "Sticky Mobile Banner",
    formatAliases: ["sticky mobile", "interscroller", "320x480", "320×480"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 320,
    height: 480,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 150 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "adformhelp.com/sticky",
    specsUrl: "https://adformhelp.com/specs",
  },
  {
    id: "mobile-square",
    publisher: "Dagens Industri / Expressen",
    publisherAliases: ["di", "expressen", "bonnier", "schibsted", "aftonbladet"],
    formatName: "Mobile Square Banner",
    formatAliases: ["mobile square", "mobil kvadrat", "320x320", "320×320"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 320,
    height: 320,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 150 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "annons.bonniernews.se/mobile",
    specsUrl: "https://annons.bonniernews.se/specifikationer/",
  },
  {
    id: "mobile-double",
    publisher: "Schibsted / Aftonbladet",
    publisherAliases: ["schibsted", "aftonbladet", "expressen", "bonnier"],
    formatName: "Mobile Double Banner",
    formatAliases: ["mobile double", "mobil dubbel", "320x160", "320×160"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 320,
    height: 160,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 100 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "schibstedforbusiness.se/specs",
    specsUrl: "https://schibstedforbusiness.se/annonsformat",
  },
  {
    id: "mobile-banner-320x50",
    publisher: "Programmatic / IAB",
    publisherAliases: ["iab", "programmatic", "google", "dv360"],
    formatName: "Mobile Leaderboard",
    formatAliases: ["mobile banner", "320x50", "320×50", "smartbanner"],
    categoryTag: "Display",
    sectionCategory: "Digital Display & High-Impact",
    width: 320,
    height: 50,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full bleed / Max 80 KB",
    fileType: "HTML5, JPG, PNG",
    colorProfile: "sRGB",
    specsLabel: "iab.com/specs",
    specsUrl: "https://www.iab.com/guidelines/iab-new-ad-portfolio/",
  },
  {
    id: "adnami-topscroll",
    publisher: "Adnami",
    publisherAliases: ["adnami", "readpeak", "high impact"],
    formatName: "Mobile Topscroll",
    formatAliases: ["topscroll", "mobile topscroll", "top scroll"],
    categoryTag: "High-Impact",
    sectionCategory: "Digital Display & High-Impact",
    width: 1080,
    height: 1920,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Safe zone 250 px top / bottom",
    fileType: "MP4 (50 MB) / 200 KB static",
    colorProfile: "sRGB",
    specsLabel: "adnami.io/topscroll",
    specsUrl: "https://adnami.io/specs/topscroll-mobile",
  },
  {
    id: "adnami-midscroll",
    publisher: "Adnami / Readpeak",
    publisherAliases: ["adnami", "readpeak", "high impact"],
    formatName: "Desktop Midscroll",
    formatAliases: ["midscroll", "desktop midscroll", "mid scroll", "wallpaper", "skin"],
    categoryTag: "High-Impact",
    sectionCategory: "Digital Display & High-Impact",
    width: 1920,
    height: 1080,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Viewport scroll takeover",
    fileType: "HTML5, Video, MP4",
    colorProfile: "sRGB",
    specsLabel: "adnami.io/midscroll",
    specsUrl: "https://adnami.io/specs/midscroll-desktop",
  },

  // =========================================================================
  // 3. OUT OF HOME (OOH & DOOH)
  // =========================================================================
  {
    id: "ooh-eurosize",
    publisher: "JCDecaux / Clear Channel",
    publisherAliases: ["jcdecaux", "bauer", "clear channel", "clearchannel", "ströer", "stroer", "wall", "citylight"],
    formatName: "Eurosize Classic",
    formatAliases: ["eurosize", "adshel", "abribus", "clp", "city light", "citylight", "busskur", "1185x1750"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 1185,
    height: 1750,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 15,
    safeZone: "Visible area: 1160 × 1720 mm · +5 mm bleed",
    fileType: "PDF/X-4 (CMYK 300 dpi)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "jcdecaux.se/specs",
    specsUrl: "https://bauermediaoutdoor.se/specifikationer/adshel",
  },
  {
    id: "ooh-uk-6-sheet",
    publisher: "JCDecaux UK / Global",
    publisherAliases: ["jcdecaux uk", "clear channel uk", "global", "london", "uk"],
    formatName: "UK 6-Sheet",
    formatAliases: ["6-sheet", "6 sheet", "six sheet", "1200x1800"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 1200,
    height: 1800,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 15,
    safeZone: "Visible area: 1170 × 1770 mm · +5 mm bleed",
    fileType: "PDF/X-4 (CMYK 300 dpi)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "jcdecaux.co.uk/specs",
    specsUrl: "https://www.jcdecaux.co.uk/production-specifications",
  },
  {
    id: "ooh-adshel-move-bus",
    publisher: "Clear Channel / Bauer Media",
    publisherAliases: ["bauer", "clear channel", "clearchannel", "bus", "buss"],
    formatName: "Adshel Move Bus",
    formatAliases: ["adshel move", "bus", "buss", "bussida", "bus side", "1450x2144"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 1450,
    height: 2144,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 15,
    safeZone: "+5 mm bleed on all edges · 15 mm text margin",
    fileType: "PDF/X-4 (CMYK 300 dpi)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "bauermediaoutdoor.se/bus",
    specsUrl: "https://bauermediaoutdoor.se/specifikationer/adshel-move",
  },
  {
    id: "ooh-kulturtavla-b1",
    publisher: "Stockholms stad / Kulturtavlor",
    publisherAliases: ["kulturtavlor", "stockholms stad", "kultur", "stureplan"],
    formatName: "Kulturtavla (70×100)",
    formatAliases: ["kulturtavla", "70x100", "70×100", "b1", "affisch"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 700,
    height: 1000,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 10,
    safeZone: "+5 mm bleed / 10 mm text margin",
    fileType: "PDF/X-4 (Fogra39 / CMYK)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "stockholm.se/kulturtavlor",
    specsUrl: "https://foretag.stockholm/tillstand/reklam-och-evenemang/affischera-pa-kulturtavlor/",
  },
  {
    id: "ooh-rulltrappstavla",
    publisher: "JCDecaux / Wall Street Media",
    publisherAliases: ["wall street", "jcdecaux", "tunnelbana", "metro"],
    formatName: "Rulltrappstavla",
    formatAliases: ["rulltrappstavla", "rulltrappa", "escalator", "464x912"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 464,
    height: 912,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 20,
    safeZone: "+5 mm bleed / 20 mm text margin",
    fileType: "PDF/X-4 (Coated FOGRA39)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "jcdecaux.se/specs",
    specsUrl: "https://www.jcdecaux.se",
  },
  {
    id: "ooh-48-sheet",
    publisher: "JCDecaux / Global / Bauer",
    publisherAliases: ["jcdecaux", "global", "clear channel", "bauer"],
    formatName: "Billboard 48-Sheet",
    formatAliases: ["48-sheet", "48 sheet", "6096x3048", "highway billboard"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 6096,
    height: 3048,
    unit: "mm",
    bleedMm: 10,
    safeMarginMm: 50,
    safeZone: "+10 mm bleed / 50 mm safe margin",
    fileType: "PDF/X-4 (10% scale or 1:1)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "jcdecaux.co.uk/48-sheet",
    specsUrl: "https://www.jcdecaux.co.uk/production-specifications",
  },
  {
    id: "ooh-stortavla",
    publisher: "Clear Channel / JCDecaux",
    publisherAliases: ["bauer", "clear channel", "clearchannel", "jcdecaux"],
    formatName: "Stortavla (4×2 m)",
    formatAliases: ["stortavla", "4000x2000", "4x2", "stortavlor"],
    categoryTag: "OOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 4000,
    height: 2000,
    unit: "mm",
    bleedMm: 5,
    safeMarginMm: 40,
    safeZone: "+5 mm bleed / 40 mm safe margin",
    fileType: "PDF/X-4 (CMYK)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "bauermediaoutdoor.se/stortavla",
    specsUrl: "https://bauermediaoutdoor.se/specifikationer",
  },
  {
    id: "dooh-vertical-1080x1920",
    publisher: "Ocean Outdoor / Clear Channel",
    publisherAliases: ["ocean", "clear channel", "clearchannel", "bauer", "jcdecaux", "dooh", "play"],
    formatName: "Digital OOH Portrait",
    formatAliases: ["ocean digital", "play", "dooh", "digital ooh", "digital eurosize", "digital portrait"],
    categoryTag: "DOOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 1080,
    height: 1920,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full canvas / No safe zone needed",
    fileType: "MP4, MOV (H.264), JPG",
    colorProfile: "sRGB",
    specsLabel: "oceanoutdoor.se/specs",
    specsUrl: "https://oceanoutdoor.se/tekniska-specifikationer",
  },
  {
    id: "dooh-landscape-1920x1080",
    publisher: "Ocean Outdoor / JCDecaux",
    publisherAliases: ["ocean", "jcdecaux", "bauer", "clear channel", "dooh"],
    formatName: "Digital OOH Landscape",
    formatAliases: ["dooh landscape", "digital landscape", "landscape screen"],
    categoryTag: "DOOH",
    sectionCategory: "Out of Home (OOH & DOOH)",
    width: 1920,
    height: 1080,
    unit: "px",
    bleedMm: 0,
    safeMarginMm: 0,
    safeZone: "Full canvas / 16:9 sRGB",
    fileType: "MP4, MOV (H.264), JPG",
    colorProfile: "sRGB",
    specsLabel: "oceanoutdoor.se/specs",
    specsUrl: "https://oceanoutdoor.se/tekniska-specifikationer",
  },

  // =========================================================================
  // 4. NEWSPRINT & MAGAZINES (PRINT)
  // =========================================================================
  {
    id: "print-tabloid-di-dn",
    publisher: "Dagens Nyheter / Dagens industri",
    publisherAliases: ["dagens nyheter", "dn", "dagens industri", "di", "bonnier", "expressen", "aftonbladet"],
    formatName: "Full Page Tabloid",
    formatAliases: ["helsida", "full page", "tabloid", "1/1", "1-sida", "252x365"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 252,
    height: 365,
    unit: "mm",
    bleedMm: 0,
    safeMarginMm: 5,
    safeZone: "Type area 5 mm from trim / No bleed",
    fileType: "PDF/X-1a (ISOnewspaper26v4)",
    colorProfile: "ISOnewspaper26v4.icc",
    specsLabel: "bonniernews.se/tabloid",
    specsUrl: "https://bonniernews.se/materialspecifikationer",
  },
  {
    id: "print-tabloid-stampen",
    publisher: "Stampen Media (GP)",
    publisherAliases: ["stampen", "stampen media", "gp", "göteborgs-posten", "goteborgs-posten", "hallands nyheter", "bohusläningen"],
    formatName: "Full Page Tabloid (Stampen)",
    formatAliases: ["helsida", "full page", "tabloid", "1/1", "254x365"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 254,
    height: 365,
    unit: "mm",
    bleedMm: 0,
    safeMarginMm: 5,
    safeZone: "Type area 5 mm from trim / No bleed",
    fileType: "PDF/X-1a (ISOnewspaper26v4)",
    colorProfile: "ISOnewspaper26v4.icc",
    specsLabel: "stampenmedia.se/specs",
    specsUrl: "https://www.stampenmedia.se/annonsering/materialspecifikationer/",
  },
  {
    id: "print-halfpage-stampen",
    publisher: "Stampen Media (GP)",
    publisherAliases: ["stampen", "stampen media", "gp", "göteborgs-posten", "goteborgs-posten"],
    formatName: "Half Page Landscape (Stampen)",
    formatAliases: ["halvsida", "halvsida liggande", "half page", "1/2", "254x180"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 254,
    height: 180,
    unit: "mm",
    bleedMm: 0,
    safeMarginMm: 5,
    safeZone: "Type area 5 mm from trim / No bleed",
    fileType: "PDF/X-1a (ISOnewspaper26v4)",
    colorProfile: "ISOnewspaper26v4.icc",
    specsLabel: "stampenmedia.se/specs",
    specsUrl: "https://www.stampenmedia.se/annonsering/materialspecifikationer/",
  },
  {
    id: "print-tabloid-svd",
    publisher: "Svenska Dagbladet (SvD)",
    publisherAliases: ["svd", "svenska dagbladet", "schibsted"],
    formatName: "Full Page Tabloid (SvD)",
    formatAliases: ["helsida", "full page", "tabloid", "1/1", "248x360"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 248,
    height: 360,
    unit: "mm",
    bleedMm: 3,
    safeMarginMm: 10,
    safeZone: "+3 mm bleed / 10 mm safe text margin",
    fileType: "PDF/X-1a (WAN-IFRAnewspaper26v5)",
    colorProfile: "WAN-IFRAnewspaper26v5.icc",
    specsLabel: "schibstedforbusiness.se/print",
    specsUrl: "https://schibstedforbusiness.se/annonsformat",
  },
  {
    id: "print-halfpage-landscape",
    publisher: "Dagens Nyheter / Dagens industri",
    publisherAliases: ["dagens industri", "di", "dn", "dagens nyheter", "bonnier", "svd"],
    formatName: "Half Page Landscape",
    formatAliases: ["halvsida liggande", "half page landscape", "half page horizontal", "1/2 liggande", "252x180"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 252,
    height: 180,
    unit: "mm",
    bleedMm: 0,
    safeMarginMm: 5,
    safeZone: "Type area 5 mm from trim / No bleed",
    fileType: "PDF/X-1a (ISOnewspaper26v4)",
    colorProfile: "ISOnewspaper26v4.icc",
    specsLabel: "bonniernews.se/halfpage",
    specsUrl: "https://bonniernews.se/materialspecifikationer",
  },
  {
    id: "print-halfpage-portrait",
    publisher: "Dagens Nyheter / Dagens industri",
    publisherAliases: ["dagens industri", "di", "dn", "dagens nyheter", "bonnier"],
    formatName: "Half Page Vertical",
    formatAliases: ["halvsida stående", "halvsida staende", "half page vertical", "1/2 stående", "122x365"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 122,
    height: 365,
    unit: "mm",
    bleedMm: 0,
    safeMarginMm: 5,
    safeZone: "Type area 5 mm from trim / No bleed",
    fileType: "PDF/X-1a (ISOnewspaper26v4)",
    colorProfile: "ISOnewspaper26v4.icc",
    specsLabel: "bonniernews.se/halfpage",
    specsUrl: "https://bonniernews.se/materialspecifikationer",
  },
  {
    id: "print-magazine-215x280",
    publisher: "Bonnier / Aller Magazine",
    publisherAliases: ["di weekend", "aller", "bonnier", "elle", "vogue", "damernas", "magasin"],
    formatName: "Full Page Magazine",
    formatAliases: ["magazine", "magasin", "weekend", "helsida magasin", "215x280"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 215,
    height: 280,
    unit: "mm",
    bleedMm: 3,
    safeMarginMm: 5,
    safeZone: "+3 mm bleed / 5 mm text margin",
    fileType: "PDF/X-4 (PSO Coated v3)",
    colorProfile: "PSOcoated_v3.icc",
    specsLabel: "bonniernews.se/magazine",
    specsUrl: "https://bonniernews.se/materialspecifikationer",
  },
  {
    id: "print-di-weekend-235x312",
    publisher: "Dagens industri Weekend",
    publisherAliases: ["di weekend", "dagens industri weekend", "weekend"],
    formatName: "Di Weekend Magazine",
    formatAliases: ["di weekend", "weekend magasin", "235x312"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 235,
    height: 312,
    unit: "mm",
    bleedMm: 3,
    safeMarginMm: 15,
    safeZone: "+3 mm bleed / 15 mm text margin",
    fileType: "PDF/X-4 (Coated FOGRA39)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "bonniernews.se/magazine",
    specsUrl: "https://bonniernews.se/materialspecifikationer",
  },
  {
    id: "print-a4",
    publisher: "Print Standard",
    publisherAliases: ["print", "magasin", "tidning", "brochure", "flyer"],
    formatName: "A4 Print",
    formatAliases: ["a4", "210x297"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 210,
    height: 297,
    unit: "mm",
    bleedMm: 3,
    safeMarginMm: 10,
    safeZone: "+3 mm bleed / 10 mm text margin",
    fileType: "PDF/X-4 (CMYK 300 dpi)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "pdfa.org/pdfx",
    specsUrl: "https://www.pdfa.org/resource/pdfx-in-a-nutshell/",
  },
  {
    id: "print-a3",
    publisher: "Print Standard",
    publisherAliases: ["print", "poster", "affisch"],
    formatName: "A3 Poster",
    formatAliases: ["a3", "297x420"],
    categoryTag: "Print",
    sectionCategory: "Newsprint & Magazines (Print)",
    width: 297,
    height: 420,
    unit: "mm",
    bleedMm: 3,
    safeMarginMm: 10,
    safeZone: "+3 mm bleed / 10 mm text margin",
    fileType: "PDF/X-4 (CMYK 300 dpi)",
    colorProfile: "CoatedFOGRA39.icc",
    specsLabel: "pdfa.org/pdfx",
    specsUrl: "https://www.pdfa.org/resource/pdfx-in-a-nutshell/",
  },
];

function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/(\d)\s*[x×*]\s*(\d)/g, "$1x$2")
    .replace(/[×*]/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

function hasAlias(haystack: string, alias: string): boolean {
  if (!haystack || !alias) return false;
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-zåäö0-9])${escaped}(?=$|[^a-zåäö0-9])`, "i").test(haystack);
}

export function matchPublisherSpec(input: {
  publisher: string;
  formatName: string;
  channelHint?: string;
  width?: number;
  height?: number;
  unit?: DimensionUnit;
}): { spec?: PublisherSpec; anomaly?: FormatAnomaly } {
  const pubNorm = norm(input.publisher || "");
  const fmtNorm = norm(input.formatName || "");
  const chNorm = norm(input.channelHint || "");
  const combined = `${pubNorm} ${fmtNorm} ${chNorm}`.trim();

  let bestSpec: PublisherSpec | undefined;
  let bestScore = 0;
  let bestPubHit = false;
  let bestFormatHit = false;

  for (const spec of SPEC_DATABASE) {
    let score = 0;

    const pubHit = spec.publisherAliases.some((a) => hasAlias(pubNorm, a));
    if (pubHit) score += 4;

    let bestAliasLen = 0;
    for (const alias of spec.formatAliases) {
      if (hasAlias(fmtNorm, alias) || hasAlias(combined, alias)) {
        bestAliasLen = Math.max(bestAliasLen, alias.length);
      }
    }
    if (bestAliasLen > 0) {
      score += 5 + Math.min(4, Math.floor(bestAliasLen / 4));
    }

    const exactFormatHit = fmtNorm === norm(spec.formatName);
    if (exactFormatHit) {
      score += 6;
    }

    if (
      input.width &&
      input.height &&
      input.width > 0 &&
      input.height > 0 &&
      (!input.unit || input.unit === spec.unit)
    ) {
      const wDiff = Math.abs(input.width - spec.width) / spec.width;
      const hDiff = Math.abs(input.height - spec.height) / spec.height;
      if (wDiff < 0.01 && hDiff < 0.01) {
        score += 5;
      }
    }

    if (input.unit && input.width && input.width > 0 && input.unit !== spec.unit) {
      score -= 6;
    }

    if (score > bestScore) {
      bestScore = score;
      bestSpec = spec;
      bestPubHit = pubHit;
      bestFormatHit = bestAliasLen > 0 || exactFormatHit;
    }
  }

  if (!bestSpec || bestScore < 6) {
    return {};
  }

  let anomaly: FormatAnomaly | undefined;
  if (
    bestPubHit &&
    bestFormatHit &&
    input.width &&
    input.height &&
    input.width > 0 &&
    input.height > 0 &&
    input.unit === bestSpec.unit
  ) {
    const wDiff = Math.abs(input.width - bestSpec.width) / bestSpec.width;
    const hDiff = Math.abs(input.height - bestSpec.height) / bestSpec.height;
    if (wDiff > 0.02 || hDiff > 0.02) {
      const standardDimensions = formatDimensionsLabel(
        bestSpec.width,
        bestSpec.height,
        bestSpec.unit
      );
      anomaly = {
        message: `Dimensions deviate from ${bestSpec.publisher} standard (${standardDimensions})`,
        standardDimensions,
        standardWidth: bestSpec.width,
        standardHeight: bestSpec.height,
        standardUnit: bestSpec.unit,
        standardBleedMm: bestSpec.bleedMm,
      };
    }
  }

  return { spec: bestSpec, anomaly };
}

export function classifyFormat(input: {
  publisher: string;
  formatName: string;
  channelHint?: string;
  fileType?: string;
  unit: DimensionUnit;
  width: number;
  height: number;
}): { categoryTag: CategoryTag; sectionCategory: SectionCategory } {
  const hay = norm(
    `${input.channelHint || ""} ${input.publisher || ""} ${input.formatName || ""} ${input.fileType || ""}`
  );

  if (
    /\b(meta|instagram|facebook|fb|ig|tiktok|snapchat|snap|linkedin|youtube|pinterest|social|some|story|stories|reel|reels)\b/.test(
      hay
    )
  ) {
    return { categoryTag: "SoMe", sectionCategory: "Social Media (SoMe)" };
  }

  if (
    /\b(dooh|digital ooh|digital utomhus|ocean outdoor|play digital|clear channel play|digital eurosize|screen)\b/.test(
      hay
    )
  ) {
    return { categoryTag: "DOOH", sectionCategory: "Out of Home (OOH & DOOH)" };
  }

  if (
    /\b(ooh|utomhus|outdoor|eurosize|adshel|buss|bus|kulturtavla|rulltrapp|stortavla|48-sheet|6-sheet|citylight|poster|affisch|jcdecaux|bauer|clear channel|ströer|stroer|wall street)\b/.test(
      hay
    ) ||
    (input.unit === "mm" && (input.width >= 450 || input.height >= 450))
  ) {
    return { categoryTag: "OOH", sectionCategory: "Out of Home (OOH & DOOH)" };
  }

  if (
    /\b(high-impact|high impact|topscroll|midscroll|adnami|takeover|skin|wallpaper|readpeak)\b/.test(
      hay
    )
  ) {
    return {
      categoryTag: "High-Impact",
      sectionCategory: "Digital Display & High-Impact",
    };
  }

  if (
    /\b(print|tryck|tidning|dagspress|newsprint|tabloid|magasin|magazine|helsida|halvsida|uppslag|kvartssida|svd|dagens industri|dagens nyheter|dn|stampen|gp|göteborgs-posten|weekend|aller|pdf\/x|cmyk|fogra)\b/.test(
      hay
    ) ||
    input.unit === "mm"
  ) {
    return {
      categoryTag: "Print",
      sectionCategory: "Newsprint & Magazines (Print)",
    };
  }

  if (
    /\b(display|banner|programmatic|iab|mpu|panorama|widescreen|leaderboard|skyscraper|mobile|desktop|html5|schibsted|bonnier|aftonbladet|expressen|adform)\b/.test(
      hay
    ) ||
    input.unit === "px"
  ) {
    return {
      categoryTag: "Display",
      sectionCategory: "Digital Display & High-Impact",
    };
  }

  return { categoryTag: "Other", sectionCategory: "Other Formats" };
}

export function inferDefaultBleedMm(
  unit: DimensionUnit,
  sectionCategory: SectionCategory,
  bleedOrSafeText?: string
): number {
  const txt = norm(bleedOrSafeText || "");
  if (/\b(no bleed|0\s*mm|utan utfall|inget utfall)\b/.test(txt)) {
    return 0;
  }
  const explicitMatch = txt.match(/(\d+(?:[.,]\d+)?)\s*mm\s*(?:bleed|utfall|beschnitt)/i);
  if (explicitMatch) {
    return parseFloat(explicitMatch[1].replace(",", "."));
  }
  const numOnly = txt.match(/^(\d+(?:[.,]\d+)?)\s*(?:mm)?$/);
  if (numOnly && unit === "mm") {
    return parseFloat(numOnly[1].replace(",", "."));
  }
  if (unit === "px") return 0;
  if (sectionCategory === "Out of Home (OOH & DOOH)") return 5;
  if (sectionCategory === "Newsprint & Magazines (Print)") return 3;
  return 3;
}

export function inferDefaultSafeMarginMm(
  unit: DimensionUnit,
  sectionCategory: SectionCategory,
  safeZoneText?: string
): number {
  if (unit === "px") return 0;
  const txt = norm(safeZoneText || "");
  const match = txt.match(/(\d+(?:[.,]\d+)?)\s*mm\s*(?:margin|marginal|text|safe)/i);
  if (match) {
    return parseFloat(match[1].replace(",", "."));
  }
  if (sectionCategory === "Out of Home (OOH & DOOH)") return 15;
  return 5;
}
