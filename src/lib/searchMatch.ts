/**
 * Home search matching (GlobalSearch.tsx). Free, no AI: loose wording still finds the
 * closest option. Filler words are dropped, words match by their root (closings → closing),
 * everyday words map to Hub words (pictures → photo, mortgage guy → lender), and a result
 * shows when about half the words match, ranked so full matches stay on top.
 */

// Keyword shortcuts — the "ask box" works without AI. `weight` overrides the usual 120 (catch-alls rank lower).
export const INTENTS: {
  re: RegExp;
  title: string;
  sub: string;
  to: string;
  weight?: number;
}[] = [
  {
    re: /\b(all tools|every tool|tools? list|list of tools|what tools|all (the )?pages|menu|everything)\b/i,
    title: "All tools",
    sub: "Every Hub tool, grouped by what it's for",
    to: "/tools",
  },
  {
    re: /\b(market (myself|me)|brand myself|get my name out|farm(ing)?|self.?promo)/i,
    title: "Market myself",
    sub: "Seller lists, postcards, Reels, your pitch link, in order",
    to: "/do/market",
  },
  {
    re: /\b(listing appointment|listing appt|listing presentation|appointment prep)/i,
    title: "Listing appointment",
    sub: "CMA, intake, pre-listing package, net sheet, deck, in order",
    to: "/do/appointment",
  },
  {
    re: /\b(link in (my )?bio|bio link|my page|my (own )?website|meet me|landing page|profile page|agent page|personal page|instagram (bio|link)|why spacematch)/i,
    title: "My page (link in bio)",
    sub: "Your own page with your photo and story, for Instagram bio, texts and emails",
    to: "/my-page",
  },
  {
    re: /\b(signature|sig ?line|sign.?off|email (footer|handle|sig)|gmail sig)/i,
    title: "Email signature",
    sub: "Make your own SpaceMatch and Real signature with your photo, cell and social links",
    to: "/signature",
  },
  {
    re: /\b(muse|meta ai|ai coach|coach|chatgpt|ai assistant|ask ai|role.?play|practice)/i,
    title: "Muse coach",
    sub: "Our playbooks inside Meta's Muse: ask it anything on the go",
    to: "/muse",
  },
  {
    re: /\b(guide|help me|where (do|is|can)|which tool|what (do|should) i use|how does (the )?hub|tour|new here|start here|lost)/i,
    title: "Hub Guide",
    sub: "Which tool to use for every situation",
    to: "/guide",
    weight: 90,
  },
  {
    re: /\b(cma|comps?\b|comparables?|value|worth|pric)/i,
    title: "Request a CMA",
    sub: "Type the address, get a branded PDF",
    to: "/new",
  },
  {
    re: /\b(lease|rent(al)? (analysis|cma)|rent comps)/i,
    title: "Request a lease CMA",
    sub: "Rental price analysis",
    to: "/lease",
  },
  {
    re: /\b(rental availability|apartment inventory|(?:available|vacant) (?:apartments?|units?)|luxury (?:rentals?|apartments?)|building websites?|move[ -]in date)\b/i,
    title: "Rental availability",
    sub: "Available units in the team's luxury buildings by neighborhood, move-in date and budget",
    to: "/rental-availability",
  },
  {
    re: /(100 ?%|\b(rental build|apartment build|apartments?\b|renter|locator|full month|pays? (a |one )?month|(doesn.?t|don.?t|not|never|won.?t) pay|no commission))/i,
    title: "100% commission rentals",
    sub: "Chicago buildings that pay a full month's rent or more, and the ones that don't pay",
    to: "/commission-rentals",
  },
  {
    re: /\b(lender|loan|mortgage|pre.?approv)/i,
    title: "Find a lender",
    sub: "Vendors › Lenders",
    to: "/resources?cat=Lenders",
  },
  {
    re: /\b(attorney|lawyer|closing attorney)/i,
    title: "Find an attorney",
    sub: "Vendors › Attorneys",
    to: "/resources?cat=Attorneys",
  },
  {
    re: /\b(inspect)/i,
    title: "Find an inspector",
    sub: "Vendors › Inspectors",
    to: "/resources?cat=Inspectors",
  },
  {
    re: /\b(contractor|plumb|electric|roof|handyman|repair|paint)/i,
    title: "Find a contractor",
    sub: "Vendors › Contractors & maintenance",
    to: "/resources?cat=Contractors",
  },
  {
    re: /\b(photo|video|stag|media|giraffe)/i,
    title: "Listing prep & media",
    sub: "Vendors › Listing prep & media",
    to: "/resources?cat=Listing%20prep%20%26%20media",
  },
  {
    re: /\b(sign(?!ature|.?off|.?in\b)|rider|flyer|business card|mailer|reel|posts?\b)/i,
    title: "Marketing request",
    sub: "Signs, flyers, posts — goes to Cris",
    to: "/forms?open=marketing-request",
  },
  {
    re: /\b(tc|contract to close|under contract|deadline)/i,
    title: "TC request",
    sub: "Open a contract-to-close file",
    to: "/forms?open=tc-request",
  },
  {
    re: /\b(open house)/i,
    title: "Open house sign-in (QR)",
    sub: "Print or show the QR code",
    to: "/forms?open=open-house-signin",
  },
  {
    re: /\b(commission|deal sheet|split)/i,
    title: "Deal / commission sheet",
    sub: "Submit a firm deal",
    to: "/forms?open=deal-sheet",
  },
  {
    re: /\b(buyer.?s? guide|seller.?s? guide|client guide|guide for (my )?(buyer|seller)|buyer packet|seller packet)/i,
    title: "Buyer & Seller guides",
    sub: "17-page guides branded with your name & photo",
    to: "/presentations?guide=buyer",
  },
  {
    re: /\b(my videos?|upload (a |my )?videos?|film(ing)?|record(ing)? (a )?video|vidchops?|editor|raw clips?|video upload)/i,
    title: "My videos",
    sub: "Upload raw clips for our editor · tutorial & ideas",
    to: "/my-videos",
  },
  {
    re: /\b(reel studio|reels?|edit (my )?video|video edit(ing)?|tiktok|shorts|captions?)/i,
    title: "Reel Studio",
    sub: "Order an edited Reel from your clips · from $12",
    to: "/reels",
  },
  {
    re: /\b(email|e-?mail template|newsletter|drip|smart plan|rent vs|rent or (buy|own)|renters?|move.?up|past clients?|sphere|nurture)/i,
    title: "Emails",
    sub: "Ready-made emails per client group · rent vs own · move-up",
    to: "/emails",
  },
  {
    re: /\b(net ?sheet|walk.?away|seller net|proceeds|closing costs?|transfer tax)/i,
    title: "Seller net sheet",
    sub: "What the seller walks away with",
    to: "/net-sheet",
  },
  {
    re: /\b(seller lists?|owner lists?|farm list|mailing list|likely sellers?|zip ?codes?|homeowner list|list of (home)?owners|mail (a|the|my) (building|neighborhood|area)|whole building|condo building)/i,
    title: "Seller lists",
    sub: "Owners most likely to sell, by ZIP or by building · no listing needed",
    to: "/seller-lists",
  },
  {
    re: /\b(mailer|mailing|postcard|direct mail|farm|farming|atn|qr code)/i,
    title: "Seller mailers",
    sub: "Branded jumbo postcards with tracked QR codes",
    to: "/mailers",
  },
  {
    re: /\b(presentation|deck|pitch|pre.?listing|listing appointment)/i,
    title: "Listing presentation",
    sub: "Download your branded deck",
    to: "/presentations",
  },
  {
    re: /\b(listing|seller|launch|portal|showing|feedback|zillow)/i,
    title: "Seller Launch Portal",
    sub: "Your listings and sellers' live pages",
    to: "/listings",
  },
  {
    re: /\b(playbook|how (do|to)|training|academy|certif|quiz|learn)/i,
    title: "SpaceMatch Academy",
    sub: "9 tracks, training videos, drills, certification checks and your progress",
    to: "/training",
    weight: 105, // catch-all: a specific tool ranks above
  },
  {
    re: /\b(call script|phone script|appointment.?setting|(book|set|get) (an |the )?(appointment|appt)|first (phone )?call)/i,
    title: "Appointment-setting call script",
    sub: "First call to a new local lead: questions in order, book the in-person meeting",
    to: "/templates?tab=scripts&q=appointment-setting",
  },
  {
    re: /\b(script|text|email template|follow.?up message)/i,
    title: "Scripts & emails",
    sub: "Copy-ready texts and emails",
    to: "/templates?tab=scripts",
  },
  {
    re: /\b(bug|broken|fix|idea|suggest|feature|add.?on|improve|not working)/i,
    title: "Suggest a fix or add-on",
    sub: "Tell Michael what to fix or add to the Hub",
    to: "/feedback",
    weight: 105, // catch-all: a specific tool ranks above
  },
  {
    re: /\b(title (company|insurance)|escrow|closing (company|office))/i,
    title: "Title & closing",
    sub: "Vendors › Title & closing",
    to: "/resources?cat=Title%20%26%20closing",
  },
  {
    re: /\b(movers?|moving (company|truck)|storage)/i,
    title: "Movers & storage",
    sub: "Vendors › Movers & storage",
    to: "/resources?cat=Movers%20%26%20storage",
  },
  {
    re: /\b(insurance|home warranty)/i,
    title: "Insurance",
    sub: "Vendors › Insurance",
    to: "/resources?cat=Insurance",
  },
  {
    re: /\b(property manage|property management|landlord)/i,
    title: "Property management",
    sub: "Vendors › Property management",
    to: "/resources?cat=Property%20management",
  },
  {
    re: /\b(lead|new client)/i,
    title: "My inbox",
    sub: "Leads and form answers",
    to: "/inbox",
  },
];

// Filler that says nothing about what they want ("I need someone to …", "where is my profile").
const STOP = new Set(
  (
    "i im i'm me my mine we our us you your a an the to for of in on at with and or but " +
    "is are was were be been am it its it's this that these those there here " +
    "can could would should will shall may might must do does did doing done " +
    "how what where who whom which when why want wants wanted need needs needed " +
    "looking look find finding get getting got show give please someone somebody anyone " +
    "anybody some something thing things like help just about up so um uh hey ok okay " +
    "hi hello take make send see know call tell put use go going gonna gotta wanna let lets " +
    "guy guys person people company one good best great really any open page"
  ).split(" "),
);

// Everyday word → Hub words. Each entry is tested against one spoken/typed word.
const SYN: [RegExp, string[]][] = [
  [
    /^(pics?|pictures?|photos?|photographers?|photography|camera|shoot|shots?)$/,
    ["photo", "media", "giraffe"],
  ],
  [
    /^(drones?|aerials?|virtual|tours?|floorplans?|matterport|3d)$/,
    ["photo", "media", "tour"],
  ],
  [
    /^(stag(e|ing|er|ers)|furnish\w*|furniture|declutter\w*)$/,
    ["staging", "media"],
  ],
  [/^(closings?|closers?|escrow|title)$/, ["attorney", "title", "closing"]],
  [/^(lawyers?|legal|law)$/, ["attorney"]],
  [
    /^(mortgages?|loans?|financ(e|ing)|bankers?|banks?|preapprov\w*|pre-?approv\w*|prequal\w*|underwrit\w*|fha|refi|refinanc\w*|lending)$/,
    ["lender", "mortgage", "loan"],
  ],
  [/^(inspect\w*|radon|termites?|sewer)$/, ["inspector", "inspect"]],
  [
    /^(fix|fixing|repairs?|handyman|plumb\w*|electric\w*|roof\w*|paint\w*|leak\w*|hvac|furnace|carpent\w*|drywall|flooring|floors?|renovat\w*|rehab)$/,
    ["contractor", "handyman", "repair"],
  ],
  [
    /^(clean\w*|maids?|junk|haul\w*|dumpsters?)$/,
    ["cleaning", "handyman", "contractor"],
  ],
  [/^(mov(e|ers?|ing)|storage|trucks?)$/, ["movers", "storage"]],
  [/^(insur\w*|warranty)$/, ["insurance"]],
  [/^(landlords?|tenants?|pm)$/, ["property management", "rental"]],
  [
    /^(apprais\w*|valuations?|valu\w*|worth|pric\w*|comparables?|comps?|estimates?|zestimate)$/,
    ["cma", "comps", "value"],
  ],
  [
    /^(rent|rents|renting|rentals?|leas\w*|apartments?)$/,
    ["rental", "lease", "rent"],
  ],
  [
    /^(flyers?|fliers?|brochures?|printing|cards?|signs?|riders?|banners?)$/,
    ["flyer", "marketing", "sign"],
  ],
  [/^(postcards?|mail|mailings?|mailers?|letters?)$/, ["mailer", "postcard"]],
  [
    /^(videos?|reels?|tiktoks?|instagram|ig|insta|social|youtube|shorts)$/,
    ["reel", "video", "social"],
  ],
  [
    /^(contracts?|paperwork|transactions?|coordinator|disclosures?|dotloop)$/,
    ["tc", "contract", "dotloop"],
  ],
  [
    /^(paid|pay|payout|paycheck|commissions?|splits?|earnings?)$/,
    ["commission", "deal sheet", "split"],
  ],
  [/^(decks?|presentations?|pitch\w*|slides?)$/, ["presentation", "deck"]],
  [/^(sell|selling|sellers?|listings?)$/, ["listing", "seller"]],
  [
    /^(owners?|homeowners?|neighbors?|neighborhoods?|farm\w*)$/,
    ["seller lists", "owner"],
  ],
  [/^(leads?|prospects?|clients?|contacts?|inquir\w*)$/, ["lead", "inbox"]],
  [
    /^(learn\w*|train\w*|courses?|class(es)?|lessons?|teach\w*|onboard\w*)$/,
    ["training", "academy", "learn"],
  ],
  [
    /^(scripts?|say|objections?|dialogues?|wording|texts?|texting)$/,
    ["script", "text"],
  ],
  [/^(net|proceeds|payoff|walkaway)$/, ["net sheet", "proceeds"]],
  [/^(signatures?|footer)$/, ["signature"]],
  [/^(showings?)$/, ["showing", "showingtime"]],
  [/^(crm|lofty|followup)$/, ["crm", "lofty"]],
  [
    /^(commercial|retail|office|industrial|warehouse|investment|multifamily|units)$/,
    ["commercial", "crexi"],
  ],
  [/^(brand\w*|logo|headshots?|bio)$/, ["brand", "marketing", "signature"]],
  [/^(coach\w*|ai|chatbot|gpt|assistant)$/, ["coach", "muse", "kohda"]],
  [/^(qr|signin|guestbook|visitors?)$/, ["open house", "qr"]],
];

/** Word root: closings → clos, lenders → lend, pictures → pictur (matched as a word start). */
export function stem(w: string) {
  for (const end of [
    "ations",
    "ation",
    "ings",
    "ing",
    "ers",
    "er",
    "ies",
    "es",
    "ed",
    "s",
    "e",
  ])
    if (w.endsWith(end) && w.length - end.length >= 4)
      return w.slice(0, -end.length);
  return w;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export type Term = { word: string; alts: RegExp[]; syn: string[] };

/** The meaningful words of a search, each with its root and the Hub words it maps to. */
export function terms(q: string): Term[] {
  const words = q
    .toLowerCase()
    .replace(/[’']/g, "")
    .split(/[^a-z0-9%#&-]+/)
    .filter(Boolean);
  const kept = words.filter(w => !STOP.has(w));
  // All filler ("help", "show me") → search the words as they are.
  return (kept.length ? kept : words).map(word => {
    const syn = SYN.filter(([re]) => re.test(word)).flatMap(([, s]) => s);
    const roots = [...new Set([stem(word), ...syn])];
    return {
      word,
      syn,
      alts: roots.map(r => new RegExp(`(^|[^a-z0-9])${esc(r)}`)),
    };
  });
}

/** Text the INTENTS regexes test: what they said plus the Hub words it maps to. */
export function intentText(q: string, ts: Term[] = terms(q)) {
  return `${q} ${ts.flatMap(t => t.syn).join(" ")}`;
}

/** A shortcut's score: its weight (120) when their own words hit it, 10 less when only a mapped word did. */
export function intentScore(
  it: { re: RegExp; weight?: number },
  q: string,
  iq: string,
) {
  const w = it.weight ?? 120;
  return it.re.test(q) ? w : it.re.test(iq) ? w - 10 : 0;
}

/** True when every term is found in the text (by root or mapped word). */
export function allIn(ts: Term[], text: string) {
  const t = text.toLowerCase();
  return ts.length > 0 && ts.every(x => x.alts.some(re => re.test(t)));
}

/**
 * 0 = no match. A field set matches when at least half the meaningful words hit
 * (any one word when only 1–2 were said); words found in the title (first field) count 3x
 * and matching every word adds a bonus, so exact matches outrank loose ones.
 */
export function score(ts: Term[], ...fields: (string | null | undefined)[]) {
  if (!ts.length) return 0;
  const hay = fields.filter(Boolean).join(" ").toLowerCase();
  const title = (fields[0] ?? "").toLowerCase();
  let s = 0;
  let hit = 0;
  for (const t of ts) {
    if (!t.alts.some(re => re.test(hay))) continue;
    hit++;
    s += t.alts.some(re => re.test(title)) ? 3 : 1;
  }
  const need = ts.length <= 2 ? 1 : Math.ceil(ts.length / 2);
  if (hit < need) return 0;
  return s + (hit === ts.length ? ts.length * 2 : 0);
}
