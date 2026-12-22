// SpaceMatch Academy playbooks (2026-10-19). Systems-first modules that sit alongside playbooks 1–20.
// Built from SpaceMatch's own tools (Hub, Lofty + Anna, CMA engine, Giraffe360/Stagifi, HeyGen/YouTube, business brokerage).
import type { Playbook } from "./playbookTypes";

export const ACADEMY_PLAYBOOKS: Playbook[] = [
  {
    id: "spacematch-os",
    n: 21,
    title: "SpaceMatch OS: How Our Machine Works",
    who: "Every agent, day one",
    minutes: 5,
    summary:
      "One map of how a lead becomes a closing here: Lofty + Anna catch it, the Hub runs it, the support team carries the paperwork. Know it and you'll never wonder where something goes.",
    tags: "system hub lofty anna support cris atom cma inbox forms how it works overview",
    sections: [
      {
        h: "The flow",
        items: [
          "Capture: website, portals, ads, YouTube, open-house QR and referrals all land in Lofty. Anna (our Lofty AI) texts company leads within minutes.",
          "Convert: you call within 1 hour, set the appointment, and book the next step before you hang up.",
          "Prove value: request a CMA in the Hub. It comes back as a branded report you can send the same day.",
          "Win: branded listing deck or buyer guide from Decks & guides, already in your name. No editing.",
          "Execute: Listing launch form → media day → Coming Soon → MLS → ads → reports. Buyers: intake → tours → offer form → TC request.",
          "Keep: closing → review request → past-client plan in Lofty. Past clients and their referrals are the cheapest leads you'll ever get.",
        ],
      },
      {
        h: "Who does what",
        items: [
          "You: conversations, appointments, negotiation, client experience. That's where your hours go.",
          "Cris: marketing (flyers, signs, Reels, listing copy). Ask with the Marketing request form.",
          "Atom: transactions (file opening, deadlines, compliance). Ask with a TC request.",
          "Michael: pricing calls, fee waivers, business and commercial deals, anything unusual.",
          "Every person in Your support team (on Home) has a Request help button. Use it instead of a text, so the ask is logged and nothing gets lost.",
        ],
        links: [
          { label: "Your support team", to: "/home#team" },
          { label: "All forms", to: "/forms" },
        ],
      },
      {
        h: "Three habits that make the system work",
        items: [
          "If it isn't in Lofty, it didn't happen. Log every call, text and note.",
          "Use the form, not a DM. Forms create a record, notify the right person and feed your Today screen.",
          "Open the Hub every morning. Today shows your leads, tasks and CMAs in one place.",
        ],
        links: [{ label: "Open Today", to: "/home" }],
      },
    ],
  },
  {
    id: "weekly-scorecard",
    n: 22,
    title: "The Weekly Scorecard: Lead Measures Beat Wishes",
    who: "Every agent, every Friday",
    minutes: 5,
    summary:
      "Closings are a result you can't control week to week. Conversations and appointments are inputs you can. Track the inputs, and the closings take care of themselves.",
    tags: "kpi scorecard conversations appointments metrics accountability weekly review time block power hour",
    sections: [
      {
        h: "Track these 5 numbers every week",
        items: [
          "Conversations: real two-way talks about real estate (calls, texts back and forth, in person). Target: 25 a week (5 a day).",
          "Appointments set: listing consults, buyer consults, CMA walk-throughs.",
          "Appointments held: set vs. held shows how well you confirm.",
          "Agreements signed: listing agreements + buyer rep agreements.",
          "Under contract / closed: the lagging result.",
        ],
      },
      {
        h: "Protect the hours that produce them",
        items: [
          "Block 9:00–11:00 every weekday for lead work only: new leads, follow-ups, prospecting. Phone on Do Not Disturb for everything else.",
          "Start with the hardest call. The rest of the block gets easier.",
          "Admin, paperwork and marketing go after lunch, or to Cris and Atom through the forms.",
        ],
      },
      {
        h: "Read your funnel",
        items: [
          "Lots of conversations, few appointments → work on the ask. Practice the objection drills.",
          "Appointments set but not held → confirm the day before and send something useful (the guide, the CMA).",
          "Appointments held, few agreements → sharpen the listing or buyer presentation.",
          "Fix one stage at a time. Review your numbers with Brandon or Michael monthly.",
        ],
        links: [
          { label: "Objection scripts", to: "/playbooks/objections" },
          { label: "Plan your year", to: "/playbooks/gci-plan" },
        ],
      },
    ],
  },
  {
    id: "gci-plan",
    n: 23,
    title: "Your Business Plan in Numbers",
    who: "Every agent, at onboarding and every January",
    minutes: 5,
    summary:
      "Work backward from the income you want to the conversations you need this week. Ten minutes of math replaces a year of guessing.",
    tags: "business plan goal gci income math reverse engineer split cap budget",
    sections: [
      {
        h: "Work backward (example)",
        items: [
          "Goal: $100,000 take-home from real estate this year.",
          "Your split: a Tier 2 agent keeps 75% before the Real cap (see the Team Agreement cheat sheet). So you need about $133,000 in GCI, plus your fees.",
          "Average commission: if your average deal pays $10,000 GCI, you need about 14 closings.",
          "Ratios (typical starting point, then use your own): 1 in 3 appointments signs, 1 in 4 signed clients closes in the year → about 168 appointments, or 3–4 a week.",
          "Appointments come from conversations. At 1 appointment per 7 conversations you need about 25 conversations a week. That's your daily 5.",
        ],
      },
      {
        h: "Know your costs",
        items: [
          "SpaceMatch admin fees per deal: listing $595, listing with a co-op broker $495, buyer rep $395, rental $195.",
          "Real Broker: $4,000 cap per cap year, $249 sign-up, $900 a year, $50 per transaction, plus post-cap transaction fees.",
          "Your own costs: MLS and association dues, license renewal, E&O, your phone, your car, marketing you pay for yourself.",
          "Set aside 25–30% of every check for taxes. You're paid as a 1099 contractor.",
        ],
      },
      {
        h: "Make it real",
        items: [
          "Write your numbers in the Growth Playbook and share them with Brandon or Michael.",
          "Team leads (50/50) close faster but pay less. Your sphere and your own marketing grow your split. Build both.",
          "Hitting a higher tier counts from your next deal. Tiers are reviewed every January 1.",
        ],
        links: [
          { label: "90-day Growth Playbook", to: "/growth" },
          {
            label: "Team Agreement cheat sheet",
            to: "/playbooks/team-agreement",
          },
        ],
      },
    ],
  },
  {
    id: "sphere-system",
    n: 24,
    title: "The Sphere System: A Database That Pays You Every Year",
    who: "Every agent",
    minutes: 5,
    summary:
      "Your best leads are people who already know you. Sort them, give each group a rhythm, and lead with something useful every time, never a 'just checking in'.",
    tags: "sphere database past clients referrals soi nurture value home value report touch plan",
    sections: [
      {
        h: "Build it this week",
        items: [
          "Load everyone you know into Lofty (phone contacts, social, past clients) with source = Sphere. These leads are yours and stay out of Anna and the company drips.",
          "Tag each person A, B or C. A = would refer you today. B = likes you, not top of mind. C = knows your name.",
          "Goal: 150+ real people in your first 90 days.",
        ],
      },
      {
        h: "The rhythm",
        items: [
          "A: a personal call or coffee every month, and a handwritten note on their home anniversary.",
          "B: a personal text every quarter with something specific (a nearby sale, a contractor rec, an event).",
          "C: a monthly market email or video from Lofty, plus your social posts.",
          "Everyone, every year: their home's value. Send a CMA or the home value report (teamspacematch.com/home-value-report) on their purchase anniversary.",
        ],
        links: [{ label: "Request a CMA", to: "/new" }],
      },
      {
        h: "Ask for referrals the right way",
        items: [
          'Ask specifically: "Who do you know who\'s talked about moving in the next year?" beats "Keep me in mind."',
          "Ask at the high points: offer accepted, closing day, the first review.",
          "Thank every referral within 24 hours, whether it closes or not. Log it with the Referral form.",
        ],
        links: [
          { label: "Referral form", to: "/forms?open=referral" },
          { label: "Script library", to: "/templates?tab=scripts" },
        ],
      },
    ],
  },
  {
    id: "reviews-referrals",
    n: 25,
    title: "Reviews: The Engine Behind Every Search",
    who: "Every agent, every closing",
    minutes: 3,
    summary:
      "Clients check reviews before they call anyone. Every closing gets a review request, and every review is reused everywhere.",
    tags: "reviews google zillow testimonial referral closing gift reputation local seo",
    sections: [
      {
        h: "Ask every time",
        items: [
          "Ask at the emotional peak: the day you hand over keys or the seller gets the wire. Text the Google review link while you're still together.",
          'Make it easy: "Would you mind sharing two sentences about what it was like working with me? Here\'s the link."',
          "Follow up once after 3 days. Never offer anything in exchange for a review.",
        ],
      },
      {
        h: "Where reviews go",
        items: [
          "Google (SpaceMatch Inc. business profile) first. It powers local search and Maps.",
          "Then Zillow and your Real Broker profile if the client is willing.",
          "Send Cris the best quote for a graphic and the listing deck's reviews page.",
        ],
        links: [
          { label: "Marketing request", to: "/forms?open=marketing-request" },
        ],
      },
      {
        h: "After the review",
        items: [
          "Set a 90-day past-client task in Lofty, then move them into your A list.",
          "Reply to every public review within a day, with a thank-you and no private details.",
        ],
      },
    ],
  },
  {
    id: "cma-first",
    n: 26,
    title: "The CMA-First Seller Appointment",
    who: "Every agent working seller leads",
    minutes: 4,
    video: "vid-cma-first",
    summary:
      "Sellers decide who's serious by who shows up prepared. Our CMA engine lets you walk in with a branded report on their home before the first meeting.",
    tags: "seller lead appointment cma value home value pre-listing conversion",
    sections: [
      {
        h: "From lead to appointment",
        items: [
          'The hook: "I\'ll put together a full value report on your home. It takes about 20 minutes to walk you through. Does Tuesday or Wednesday work better?"',
          "Ask the 4 questions before you hang up: why move, by when, where to next, and what they think it's worth.",
          "Send the Seller Intake form so their upgrades and condition are in the CMA.",
        ],
        links: [
          { label: "Seller intake form", to: "/forms?open=seller-intake" },
        ],
      },
      {
        h: "Build the report",
        items: [
          "Request the CMA in the Hub with every upgrade (what + year) and the condition. Better inputs, better price.",
          "Read the notes on what to confirm, and set the list price you'd defend. The PDF rebuilds at your price.",
          "Send the Pre-Listing Package the day before. No pricing in it; the price is for the meeting.",
        ],
        links: [
          { label: "Request a CMA", to: "/new" },
          { label: "Listing deck", to: "/presentations" },
        ],
      },
      {
        h: "In the meeting",
        items: [
          "Walk the comps together. Let them pick the most similar sale; people trust a number they helped find.",
          "Show three net-sheet scenarios, then recommend one price and explain the search band.",
          "Ask for the listing with the agreement ready in dotloop. Not today? Book the next date before you leave.",
        ],
      },
    ],
  },
  {
    id: "before-market",
    n: 27,
    title: "Before-Market Launch: Make Every Listing an Event",
    who: "Listing agents",
    minutes: 4,
    summary:
      "The first 10 days on market decide the price. We build demand before day one with professional media, Coming Soon done legally, and a buyer list ready to go.",
    tags: "coming soon pre market giraffe360 stagifi virtual staging media clear cooperation launch",
    sections: [
      {
        h: "Two weeks out",
        items: [
          "Signed listing agreement and disclosures in dotloop. Send the Listing launch form.",
          "Book media day: Giraffe360 photos, 3D tour and floor plan. Empty or dated rooms → virtual staging by Stagifi.",
          "Prep visit with the seller: declutter, repairs worth doing, lights and blinds.",
        ],
        links: [
          { label: "Listing launch form", to: "/forms?open=listing-launch" },
        ],
      },
      {
        h: "Coming Soon, the legal way",
        items: [
          "Clear Cooperation: once you market it publicly (sign, social, email blast), it must be on MLS within 1 business day.",
          "Use MLS Coming Soon status if the seller agrees, and get their OK in writing.",
          "Tease it to your buyer list and the team first, so day one opens with showings booked.",
        ],
      },
      {
        h: "Day one and after",
        items: [
          "Reel and listing copy from Cris, the property page on the website, broker broadcast, and ads if they're in the plan.",
          "First-weekend open house. Every visitor signs in with the QR form.",
          "The seller sees views, saves, showings and ad results on their Hub listing page. Report on Day 7 and review strategy on Day 14.",
        ],
        links: [
          { label: "My listings", to: "/listings" },
          { label: "Listing Launch playbook", to: "/playbooks/listing-launch" },
        ],
      },
    ],
  },
  {
    id: "commission-talk",
    n: 28,
    title: "Explaining Your Value After the NAR Settlement",
    who: "Every agent, buyer and seller side",
    minutes: 4,
    summary:
      "Compensation is negotiable and has to be in writing before you tour. Agents who explain their value clearly win; agents who get awkward about it lose.",
    tags: "commission compensation buyer agreement nar settlement value proposition fee negotiation",
    sections: [
      {
        h: "What changed (Aug 2024)",
        items: [
          "Buyers sign a written agreement before the first tour, with your compensation spelled out.",
          "Offers of buyer-agent compensation can't be posted on MLS. They're negotiated in the deal.",
          "Commissions were always negotiable. Now every client knows it, so say it first.",
        ],
      },
      {
        h: "Buyer side",
        items: [
          "\"My fee is in this agreement. Many sellers still contribute to it, and I'll ask for that in every offer. If a seller doesn't, here's how we handle it.\"",
          "Walk through what you do: search, access, pricing advice, negotiation, attorney and inspection coordination, deadlines through closing.",
          "Use the Showing Agreement for a one-off tour, and the Exclusive Buyer Rep Agreement for real clients.",
        ],
        links: [
          {
            label: "Buyer guide (your branding)",
            to: "/presentations?guide=buyer",
          },
        ],
      },
      {
        h: "Seller side",
        items: [
          "Talk net, not percentage: what they walk away with after price, fees and time on market.",
          "Show the launch system and the reports they'll get. That's what the fee pays for.",
          "Discuss whether to offer buyer-agent compensation as a strategy (more buyers can afford to use an agent), never a requirement.",
          "Never promise a reduced fee. Only Michael can change fees or waive the admin fee.",
        ],
        links: [
          {
            label: "Seller guide (your branding)",
            to: "/presentations?guide=seller",
          },
        ],
      },
    ],
  },
  {
    id: "biz-radar",
    n: 29,
    title: "Business & Commercial Radar: Our Edge",
    who: "Every agent",
    minutes: 4,
    summary:
      "Michael has sold over 100 businesses. Every homeowner you meet might own a business, a building or a lease that's ending. Spot it, hand it off, and keep a role in the deal.",
    tags: "business sale commercial referral owner laundromat building lease investor edge opportunity",
    sections: [
      {
        h: "Listen for these",
        items: [
          '"I own a laundromat / restaurant / shop." Owners thinking about retiring or moving are business-sale leads.',
          '"We own the building our business is in" or a 2–6 unit they\'ve held for years: commercial or investment sale.',
          '"Our lease is up next year": leasing or a purchase of their own space.',
          "Buyers asking about investment properties or buying a business with an SBA loan.",
        ],
      },
      {
        h: "What to do",
        items: [
          "Don't value it yourself, and don't share anything about the business publicly. Business sales are confidential from the first conversation.",
          "Send the Business Seller or Business Buyer form, or a Lead hand-off to Michael with what you heard.",
          "Michael prices it with you and runs the add-back and loan-capacity check. Your role and split are confirmed in writing before marketing starts.",
        ],
        links: [
          { label: "Business seller form", to: "/forms?open=business-seller" },
          { label: "Business buyer form", to: "/forms?open=business-buyer" },
          { label: "Lead hand-off", to: "/forms?open=lead-handoff" },
        ],
      },
      {
        h: "Learn the basics",
        items: [
          "Know what SDE means and why lenders underwrite tax returns, not P&Ls.",
          "Know that NDA comes before any financials, and that the teaser never names the business.",
        ],
        links: [
          {
            label: "Business valuation basics",
            to: "/playbooks/business-valuation",
          },
          {
            label: "Commercial playbook",
            to: "/playbooks/commercial-business",
          },
        ],
      },
    ],
  },
  {
    id: "ai-toolkit",
    n: 30,
    title: "AI Toolkit for Agents: Faster, Not Sloppier",
    who: "Every agent",
    minutes: 6,
    summary:
      "AI writes the first draft in seconds. You check the facts, fair housing and tone. Here are the prompts that save us hours, and the lines you never cross.",
    tags: "ai chatgpt prompts listing description follow up text video script automation viktor",
    sections: [
      {
        h: "What we already automate for you",
        items: [
          "Anna answers new company leads in minutes, any hour. You take over the real conversation.",
          "The CMA engine pulls comps and builds a branded report and workbook from your request.",
          "Decks and client guides arrive already in your name and photo.",
          "Ask for anything else you do over and over (a report, a checklist, a mailing) with Request help on Michael's card. If it's repeatable, we'll automate it.",
        ],
      },
      {
        h: "Prompts that work (copy, then fill the brackets)",
        items: [
          'Listing copy: "Write a 150-word MLS description for [beds/baths/sqft, key upgrades with years, location features]. Describe the home, not the buyer. No superlatives I can\'t prove."',
          'Follow-up text: "Write a 2-sentence text to [name], a [buyer/seller] who [last thing they said]. Friendly, no pressure, end with one easy question."',
          "Video script: \"Write a 30-second Reel script answering '[real client question]' for [neighborhood]. Hook in the first 3 seconds, one stat, one call to action.\"",
          'Objection prep: "Act as a seller who thinks my fee is too high. Push back 3 times. Then tell me what I did well and what to fix."',
          'Market update: "Turn these numbers [paste MLS stats] into a 5-line email a homeowner would actually read."',
        ],
      },
      {
        h: "Lines you never cross",
        items: [
          "Never paste client SSNs, bank statements, contracts or financials into a public AI tool.",
          "Check every fact against MLS and public records. AI invents square footage, schools and taxes with confidence.",
          "Run listing copy through the fair-housing check: features only, no 'perfect for families' or similar.",
          "Every published piece shows the brokerage: SpaceMatch Inc. · a team of Real Broker, LLC.",
        ],
        links: [
          {
            label: "Fair housing & advertising",
            to: "/playbooks/fair-housing",
          },
          { label: "Your support team", to: "/home#team" },
        ],
      },
    ],
  },
  {
    id: "video-leadgen",
    n: 31,
    title: "Video-First Lead Gen: Reels, YouTube & AI Avatars",
    who: "Every agent",
    minutes: 5,
    summary:
      "Video builds trust before the first call. Short Reels for reach, YouTube for search, and AI avatar video so you can be consistent without filming every day.",
    tags: "video youtube reels heygen avatar content lead generation search seo instagram",
    sections: [
      {
        h: "The 3-part content system",
        items: [
          "Reach: 2–3 Reels a week on Instagram. Listings, neighborhoods, and real client questions answered in 30 seconds.",
          'Search: YouTube videos people find for years: "Moving to Evanston", "Cost of selling in Chicago", "Condo vs. townhouse in Lakeview".',
          "Consistency: AI avatar video (HeyGen) turns a script into a video in your likeness. The team already runs this for our YouTube channel.",
        ],
      },
      {
        h: "Make each video count",
        items: [
          "Hook in the first 3 seconds with the question or the number.",
          "One idea per video. Captions on (most people watch muted).",
          "End with one call to action: \"Text me 'VALUE' for a free home value report\" or the team line.",
          "Brokerage name on screen or in the caption. Seller's OK before you show their home.",
        ],
      },
      {
        h: "Turn views into leads",
        items: [
          "Reply to comments and DMs within a few hours, then move to text.",
          "Add every real inquiry to Lofty with source = Instagram or YouTube.",
          "Want your own avatar or a video series? Send a Marketing request; Cris and Michael will set it up.",
        ],
        links: [
          { label: "Marketing request", to: "/forms?open=marketing-request" },
          { label: "Instagram & video basics", to: "/playbooks/social-video" },
        ],
      },
    ],
  },
  {
    id: "ads-analytics",
    n: 32,
    title: "Ads & Analytics: Read the Numbers Sellers Care About",
    who: "Listing agents and anyone running ads",
    minutes: 5,
    summary:
      "Instagram, Google and Lofty ads only matter if you can read them. Know the 4 numbers, report them to sellers weekly, and fix the weakest one.",
    tags: "ads instagram meta google lofty analytics reach clicks cost per lead conversion report",
    sections: [
      {
        h: "The 4 numbers",
        items: [
          "Reach: how many people saw it. Tells you if the audience is big enough.",
          "Clicks and click rate: did the photo and headline make people stop? Under about 1% → change the first photo or the headline.",
          "Leads and cost per lead: what each inquiry cost. Compare it across Instagram, Google and Lofty, not against a guess.",
          "Contact rate: how many of those leads you actually reached. Ads are wasted without speed-to-lead.",
        ],
      },
      {
        h: "Listing ads",
        items: [
          "Every active listing has an Ad campaigns card on its Hub listing page: Instagram, Google, Lofty and the website, with status and results.",
          "Update it when a campaign starts or ends. Sellers see it on their listing page, so it is part of your weekly report.",
          "Sellers see results, not budgets. Talk about reach, clicks and showings.",
        ],
        links: [{ label: "My listings", to: "/listings" }],
      },
      {
        h: "Lead-gen ads",
        items: [
          "Company ads feed Lofty as team leads (50/50). They're paid for, so they get your fastest response.",
          "Running your own ads? Use your own landing page or Lofty lead form, tag the source, and show the brokerage name in every ad.",
          "Judge an ad after it has had a fair test (a week or about 1,000 people reached), not after one day.",
        ],
        links: [{ label: "Speed-to-Lead", to: "/playbooks/speed-to-lead" }],
      },
    ],
  },
  {
    id: "first-paycheck",
    n: 33,
    title: "Your First Paycheck: the 30-Day Plan",
    who: "Agents who need a closing soon (new, or licensed with little production)",
    minutes: 5,
    video: "vid-first-paycheck",
    summary:
      "One hour a day for 30 days, aimed at one thing: a signed agreement. Brand and social media (the 90-day plan) keep running in the background, but this hour is only conversations.",
    tags: "first deal paycheck 30 day plan new agent production appointments daily routine study what to learn",
    sections: [
      {
        h: "Your daily hour",
        items: [
          "15 minutes: practice. Run the appointment call or today's objection with your Muse coach, out loud.",
          "30 minutes: talk to people. New leads first (Speed-to-Lead), then quiet Lofty leads, then home-value calls to people you know.",
          "15 minutes: log and book. Every call and text goes in Lofty with a next task. Book the next step before you hang up.",
          "Same time every day. Put it on your calendar as an appointment you can't move.",
        ],
        links: [
          { label: "Muse coach", to: "/muse" },
          { label: "My inbox", to: "/inbox" },
        ],
      },
      {
        h: "Week by week",
        items: [
          "Week 1, get in front of people: Speed-to-Lead, the objections playbook, and work every lead in your inbox. Goal: 25 real conversations.",
          "Week 2, seller appointments: 10 home-value calls a day to homeowners you know. Every yes gets a CMA request (4 per month are included). Goal: 2 CMA walk-throughs booked.",
          "Week 3, fast money: rentals close in weeks, not months. Send renters buildings that pay commission, and host one open house on a team listing. Goal: 1 lease or 3 buyer leads from the open house.",
          "Week 4, turn people into clients: buyer consultation with a signed buyer agreement, and how to write an Illinois offer. Pick one pay-at-closing lead source with Michael.",
          "Goal by day 30: 2 appointments held and 1 signed agreement (listing, buyer or lease).",
        ],
      },
      {
        h: "Count these every Friday",
        items: [
          "Conversations (a real back-and-forth, not a voicemail).",
          "Appointments set, appointments held.",
          "Agreements signed.",
          "If conversations are low, the problem is time on the phone. If appointments are low, practice the ask. If agreements are low, bring the recording or notes to Michael.",
        ],
        links: [{ label: "Weekly scorecard", to: "/playbooks/weekly-scorecard" }],
      },
      {
        h: "Ask for help early",
        items: [
          "Before your first CMA walk-through or buyer consultation, do a 10-minute role-play with Michael or a team lead.",
          "Pricing, fee questions, business or commercial leads: Michael, the same day.",
          "Stuck on a lead? Write what you said and what they said, and ask in Slack. Specific questions get fast answers.",
        ],
      },
    ],
  },
  {
    id: "home-value-calls",
    n: 34,
    title: "Home-Value Calls to People You Know",
    who: "Every agent building a seller pipeline",
    minutes: 5,
    video: "vid-home-value-calls",
    summary:
      "The fastest way to a listing appointment is a homeowner who already knows you. Offer a free, no-pressure value report, then walk them through it in person.",
    tags: "sphere calls home value cma script seller appointment past clients friends neighbors call list",
    sections: [
      {
        h: "Who to call",
        items: [
          "Homeowners you know: past clients, friends, family, neighbors, parents from school, people from your gym or church.",
          "Your Lofty sphere tagged A and B first, then C.",
          "Only call people you know or who asked to hear from you. Cold numbers must be checked against the Do Not Call list first. Ask Michael before any cold calling.",
        ],
        links: [{ label: "The sphere system", to: "/playbooks/sphere-system" }],
      },
      {
        h: "The call (under 3 minutes)",
        items: [
          '"Hi {name}, it\'s {you}. Quick one: I\'m doing free home-value updates for homeowners I know this month, since prices in {area} moved this year. Want me to run yours? No strings."',
          'Yes → "Great. Anything you\'ve updated since you bought, like the kitchen, roof or a bathroom?" Then: "I\'ll have it in a couple of days. It\'s easier to walk through in person, 15 minutes. Is Tuesday evening or Saturday morning better?"',
          'Not now → "Totally fine. Can I send it by text anyway, so you have it?" Then follow up by phone 2 days later.',
          'Always end with: "And if you hear of anyone thinking about moving, I\'d love to help them."',
        ],
      },
      {
        h: "Common answers",
        items: [
          '"We\'re not selling." → "That\'s exactly who this is for. Most people just like knowing what their biggest asset is worth."',
          '"I already know, I checked Zillow." → "Zillow is a good start. I look at the actual sales on your street and what buyers paid for updates. It\'s usually different."',
          '"Just email it." → Send it, and book a call to walk through it. The walk-through is where the relationship happens.',
        ],
        links: [{ label: "Objections playbook", to: "/playbooks/objections" }],
      },
      {
        h: "After the call",
        items: [
          "Log the call in Lofty, tag Home Value, and set the next task.",
          "Request the CMA in the Hub the same day. You get 4 per month included.",
          "Book the walk-through with two time options. Use the CMA-first appointment playbook to run it.",
          "10 calls a day for a week is about 50 calls. Track how many say yes, so you learn your own numbers.",
        ],
        links: [
          { label: "Request a CMA", to: "/new" },
          { label: "CMA-first appointment", to: "/playbooks/cma-first" },
        ],
      },
    ],
  },
  // >>> devonshire-case-study (generated by data/agent_training/devonshire_case_study/gen_ts.py)
  {
    id: "dev-story",
    n: 35,
    title: "Case Study: How We Won 25 Devonshire (Oak Brook)",
    who: "Every agent who goes on listing appointments",
    minutes: 6,
    video: "vid-dev-story",
    summary:
      "A $1.7M Oak Brook listing, won on Dec 5, 2026 by Michael and Brendan. The owner filled in a home-value form on our website. Four days later we walked in with a printed plan for that exact house, built by the Hub, and walked the owner through it page by page. This track shows every step so you can run it on your next appointment.",
    tags: "case study devonshire oak brook listing appointment won seller page printout cma brendan michael win how we won",
    sections: [
      {
        h: "The timeline",
        items: [
          "Mon Dec 1, 11:46 AM: the owner asks for a home value on spacematchinc.com. The automatic estimate says about $1.54M.",
          "Thu Dec 3: the Hub CMA pulls the MRED sales within a mile. Adjusted comps put the list price at $1,729,000, about $190K above the automatic estimate. Never walk in with a website estimate.",
          "Sat Dec 5, morning: the CMA's seller page goes live in the Hub. Michael prints it: 10 pages, big type.",
          "Sat Dec 5, 11:00 AM: a 30-minute walk through the house with the owner, about 40 minutes at the table with the printout, then a 25-minute video walk of everything to fix.",
          "The price gap: the owner hoped for $2M, backed by a bank appraisal of $1.9M to $2.0M. At the table Brendan worked out what a brand-new house there would cost: $2.0M to $2.3M at most. A 1990s house can't sell for new-build money, so the ceiling is about $1.7M. The owner didn't like that answer at first.",
          "Result: we won the listing anyway, because the plan answered his real goal (retire, downsize, get out) and every number had proof behind it.",
        ],
      },
      {
        h: "Why we won, in six lines",
        items: [
          "Proof, not promises: every claim pointed to a page in the printout with that house's own numbers.",
          "Their life before their house: the owner's goal (move to a smaller ranch) shaped the whole plan.",
          "The truth about price: he hoped for $2M. We showed that a brand-new house there costs $2.0M to $2.3M, so an older house tops out near $1.7M.",
          "A system they could watch: agent call list, private preview, video ads, QR-tracked mailers and a live seller dashboard.",
          "Two brokers on one house: Michael on pricing and the launch, Brendan on showings and negotiation.",
          "A next step before we left: a written repair list from our video, and a search for their next home.",
        ],
      },
      {
        h: "How to use this track",
        items: [
          "Read the six short Devonshire modules in order. Each one names the Hub tool we used and has a button to it.",
          "Keep the real Devonshire page open while you read. It is the exact page we printed.",
          "Role-play the table talk with Muse or a team lead, then pass the 5-question check.",
          "This was rebuilt from Michael's Fieldy recording. The owner's words are paraphrased and their personal details left out, because Illinois requires everyone's consent to record. Never share a client recording outside the team.",
        ],
        links: [
          { label: "Open the Devonshire seller page", href: "https://hub.spacematchinc.com/plan/25-devonshire-dr-oak-brook" },
          { label: "Request a CMA", to: "/new" },
        ],
      },
    ],
  },
  {
    id: "dev-prep",
    n: 36,
    title: "Devonshire 1: Before You Go (CMA, Seller Page, Printout)",
    who: "Any agent with a listing appointment this week",
    minutes: 5,
    video: "vid-dev-prep",
    summary:
      "The appointment was won before we rang the bell. One CMA request in the Hub built both the price and the seller page we printed.",
    tags: "devonshire cma seller page build my seller page printout print my requests co-agent prepare listing appointment",
    sections: [
      {
        h: "Step 1: Request the CMA the right way",
        items: [
          "Hub, Request a CMA. Purpose: Listing appointment. Leave Build my seller page switched on (it is on by default).",
          "Put in every upgrade and the condition you know. For Devonshire: 5 bedrooms, 0.59 acre, Brook Forest, Butler 53 and Hinsdale 86 schools, plus the additions.",
          "Going with a partner? Pick them as co-agent so both cards show on the page. Brendan's card sat next to Michael's.",
        ],
        links: [
          { label: "Request a CMA", to: "/new" },
        ],
      },
      {
        h: "Step 2: Check the seller page on My requests",
        items: [
          "When the CMA is ready, My requests shows a Seller page panel: Open, Copy, Text, Email, co-agent, price shown or hidden, front photo, and how many times the owner opened it.",
          "Read every number before the owner does. If something looks off (owner name, unit count, a bedroom you have not confirmed), fix it or ask Michael. Never print a number you can't explain.",
          "Price: we hid it on the page. The CMA said $1,729,000 and we said it out loud at the table, after the owner had seen the market story.",
        ],
        links: [
          { label: "My requests", to: "/requests" },
        ],
      },
      {
        h: "Step 3: Print it and bring it",
        items: [
          "Open the page and print it: browser Print, then your printer or Save as PDF. About 10 pages in big type.",
          "Bring two copies: one for the owner to hold and write on, one for you.",
          "Also bring the full CMA with adjusted comps, a net sheet and your listing agreement, ready to sign.",
          "Why print? A plan on the kitchen table gets read, pointed at and kept. A link gets skimmed later, if at all.",
        ],
        links: [
          { label: "Net sheet", to: "/net-sheet" },
        ],
      },
      {
        h: "Step 4: The night before",
        items: [
          "Read the page out loud once. Know the three market numbers by heart (Devonshire 4).",
          "If the owner may expect more than the comps say, prepare the new-construction math: the newest new-build sale nearby and what a premium build would cost. At Devonshire that was the gap between $2M hoped and $1.7M real.",
          "Split the roles the way the page does. At Devonshire: Michael owns pricing and the launch, Brendan owns showings and negotiation.",
        ],
      },
    ],
  },
  {
    id: "dev-walkthrough",
    n: 37,
    title: "Devonshire 2: Walk the House First",
    who: "Any agent on a listing appointment",
    minutes: 4,
    video: "vid-dev-walkthrough",
    summary:
      "We spent the first 30 minutes walking the house with the owner before anyone sat down. You learn the house, and the owner learns you.",
    tags: "devonshire walkthrough tour inspection sump pump radon appraisal additions square footage notes listing appointment",
    sections: [
      {
        h: "What we did",
        items: [
          "Let the owner give the tour. In each room we asked what is original, what was added and when.",
          "Noticed the details out loud: the wood-burning fireplace, the Trex deck, the additions. Owners notice when you notice.",
          "Flagged inspection items early and kindly. The sump pit needed a sealed lid, because a buyer's inspector and radon test will flag an open pit.",
          "Asked about the paperwork. The owner had a bank appraisal in the $1.9M to $2.0M range and was hoping for $2M. Note it, don't argue it on the walk. We also asked how big the additions are; our camera measures the square footage on media day.",
          "Ended the tour with: 'I already have an idea. Let's sit down and have a chat.'",
        ],
      },
      {
        h: "Why it works",
        items: [
          "You can't price or prep what you haven't seen. The repair list and the price talk both came from this walk.",
          "It is low pressure. The owner is the expert for 30 minutes, which builds trust before you ask for anything.",
          "It gives you true talking points for the video and the private-preview teaser.",
        ],
      },
      {
        h: "Your checklist on the walk",
        items: [
          "Notes on your phone: features, updates with years, anything a buyer's inspector will flag.",
          "Photos only with permission.",
          "Don't price room by room. Save the number for the table.",
        ],
      },
    ],
  },
  {
    id: "dev-goal",
    n: 38,
    title: "Devonshire 3: Sit Down and Ask About Their Life First",
    who: "Any agent on a listing appointment",
    minutes: 4,
    video: "vid-dev-goal",
    summary:
      "Michael's first question at the table was not about the house: 'What is your goal? If you had it your way?' The answer set up everything after it.",
    tags: "devonshire discovery goal downsizing ranch timeline exit plan bridge loan heloc next home story listing appointment questions",
    sections: [
      {
        h: "The questions we asked",
        items: [
          "'What is your goal, in your life? If you had it your way?'",
          "'If you move to something smaller, what size feels right?' The owner wanted a ranch, about 2,500 to 3,000 square feet, everything on one floor.",
          "'Let's say we found a house and you liked it. Are you ready whenever, or do you have a timeline?'",
          "What they owe against the house today. Ask it plainly: you need it for the net sheet and for how they buy the next home.",
          "Why we asked: 'I have to understand it to know what the exit plan is for you.'",
        ],
      },
      {
        h: "Tell a story that matches theirs",
        items: [
          "Michael told a matching story: a Lake Forest client downsizing from about 6,000 square feet. We used a home-equity line to buy the next home first, moved them, cleaned up, fixed the small cracks, then listed at $2.2M.",
          "One story that sounds like their life beats ten statistics. Keep two or three ready from your own deals or the team's.",
        ],
      },
      {
        h: "Solve the next home, not just the sale",
        items: [
          "Downsizers are afraid of having nowhere to go. Show them you will find the next home: we started the ranch search the same day.",
          "Name the money options and bring in a lender: a bridge loan or home-equity line to buy first, or sell first. Don't give loan advice yourself.",
          "With the money lined up, they can offer like a cash buyer on the next home. That is a real edge when good ranches are scarce.",
        ],
        links: [
          { label: "Lenders in Resources", to: "/resources" },
          { label: "Net sheet", to: "/net-sheet" },
        ],
      },
    ],
  },
  {
    id: "dev-price",
    n: 39,
    title: "Devonshire 4: From $2M Hoped to $1.7M Real (the New-Construction Test)",
    who: "Any agent presenting a list price to an owner who expects more",
    minutes: 6,
    video: "vid-dev-price",
    summary:
      "The owner hoped for $2M and had a bank appraisal to back it. We didn't argue. Brendan worked out, at the table, what a brand-new house there would cost: $2.0M to $2.3M at most. A 1990s house can't beat new construction, so the ceiling is about $1.7M. Then the page's market numbers backed it up.",
    tags: "devonshire pricing appraisal new construction build cost ceiling expectations 2 million overpriced adjusted comps price bracket multiple offers days on market",
    sections: [
      {
        h: "Start where the owner is",
        items: [
          "The owner hoped for $2M. A bank appraisal done for a home-equity line said $1.9M to $2.0M. Our website estimate said about $1.54M, and Zillow about $1.6M.",
          "Say why the bank number is high: 'That's a bank appraisal for an equity line. It tries to give you as much as possible. A buyer's lender will be stricter.'",
          "A buyer's agent is a stranger protecting their client. They use adjusted comps: if a comp has 8 bedrooms and this house has 6, it gets adjusted down. Same for lot size.",
        ],
        links: [
          { label: "Pricing conversations", to: "/playbooks/pricing" },
        ],
      },
      {
        h: "The new-construction test (this is what moved the room)",
        items: [
          "Ask the question a $2M buyer asks: 'For that money, could I buy brand new?'",
          "The most recent nearby sale was new construction at $2.16M.",
          "Brendan priced a new build right in front of the owner: start at a standard build cost, add the premium finish a $2M buyer expects, add the builder's profit ('they've got to make money'). Top of the range: $2.3M.",
          "So brand new runs $2.0M to $2.3M. Devonshire was built in the 1990s, with additions and updates that are older choices, not today's finishes.",
          "A buyer with $2M can buy new. An older house has to be the clear deal next to new, so the going rate is about $1.7M at most.",
          "Do the math on paper with the owner watching. A number they watched you build is a number they can't call made up.",
        ],
      },
      {
        h: "Then the page backs it up",
        items: [
          "Within a mile, 16 of the last 31 sales from $1.3M to $2.16M closed within two weeks, at a median 100% of their first ask.",
          "The 10 that sat 60+ days sold for a median 5.6% under their first ask: about $95,000 on a $1.7M home.",
          "Only 1 public listing from $750K to $3M within a mile, and 2 private listings nearby go public in January. December is the window.",
          "'If you put it in the right price bracket, people fight for your house and bring a higher number on their own free will.' Overprice it and you're cutting the price while everyone asks what's wrong with the house.",
          "Our CMA number: $1,729,000. It sits right at the ceiling the new-construction math gave.",
        ],
      },
      {
        h: "When they don't like the answer",
        items: [
          "He didn't like $1.7M. We didn't drop the number. Michael went back to his goal: he's retired and wants to downsize and get out.",
          "'I can do that, but you're going to have to listen to me.' Then show the plan that gets them there: the marketing, the next-home search, and calling neighbors to say we have a buyer ready.",
          "That's when he said: come back with the game plan and we'll start.",
          "Be honest about condition too. As is, buyers would discount it toward $1.5M. The repair list from the video walk is how we get it to $1.7M (Devonshire 6).",
        ],
      },
      {
        h: "Say it honestly",
        items: [
          "'I'm a straight shooter. I don't sugar-coat anything. We could say two million something, but the market isn't saying that, and I'd look bad at the end of the day.'",
          "'We're not hungry for the commission. We want you to look back and say: these are good guys.'",
        ],
      },
    ],
  },
  {
    id: "dev-show",
    n: 40,
    title: "Devonshire 5: Show the System, Page by Page",
    who: "Any agent on a listing appointment",
    minutes: 6,
    video: "vid-dev-show",
    summary:
      "'I want to show you something nobody else can prove they do, except us.' This is the part that won it. Every promise matched a page in the printout and a tool in the Hub.",
    tags: "devonshire marketing showingtime marketview top agent network tan private listing video ads geofence mailers qr seller dashboard app homes.com stagifi two agents",
    sections: [
      {
        h: "What we walked through, in order",
        items: [
          "Agent calls before launch. 'We don't just sit on the MLS waiting for buyers. We go look for them.' The page lists the 23 agents who brought buyers to the 31 nearby sales (3 of them brought 12), plus ShowingTime MarketView agent targeting. We call them before we go live.",
          "Private preview. MLS Private plus the Top Agent Network (1,269 top agents) before the public sees it. 'We're creating demand before it starts.'",
          "Video ads that follow buyers. 'Ever looked at something online and then it follows you to every site? We do that for your house.' Teaser video ads on Instagram, Facebook, YouTube and TikTok, aimed at $1M+ buyers in the area.",
          "Our own buyers. Personal emails and texts to the buyers in our database whose search fits the price and area.",
          "Neighbor mailers with a QR code for each home. 'When someone scans it, it comes to my phone, my team calls them, and I know which house it came from.'",
          "The seller app. 'I don't just tell you and promise you things. You'll have an app. In the middle of the night you can open it and see everything we're doing.' Show the demo dashboard.",
          "Two brokers. 'Am I going to be here for every open house? I can't. That's why you see both of us here.' The door is always open for buyers.",
          "Phase 2 if the preview doesn't bring the right offer: media day, digital staging by Stagifi (our own company), MLS Active, viral boost, Homes.com member placement, Day 7 and Day 14 reviews.",
        ],
      },
      {
        h: "Where each one lives in the Hub",
        items: [
          "Seller page and printout: Request a CMA, then My requests.",
          "Seller dashboard demo: open it on your phone and hand it over.",
          "QR-tracked neighbor postcards: Mail the neighbors.",
          "Video ads, boosts and launch: your listing in Listings, then the 2-step launch.",
          "Teaser and launch Reels: Reel Studio.",
          "Private-preview steps: the Before-market playbook.",
          "Digital staging and media: Resources, Listing prep.",
        ],
        links: [
          { label: "Seller dashboard demo", to: "/demo/seller" },
          { label: "Mail the neighbors", to: "/mailers" },
          { label: "Listings", to: "/listings" },
          { label: "Reel Studio", to: "/reels" },
          { label: "Before-market playbook", to: "/playbooks/before-market" },
        ],
      },
      {
        h: "Say it the verified way",
        items: [
          "Quote the numbers printed on the page, not memory. Our buyer database on the page is 13,168 buyers (Dec 2026).",
          "ShowingTime: say 'every agent who brought a buyer to a sale near you in the past year.' Don't say 'every broker who ever looked here'; we can't prove that.",
          "Top Agent Network: invite-only, 1,269 agents. Our September broadcast was opened by 51%.",
          "Homes.com figures are averages for member listings, not a promise. Say so.",
        ],
      },
    ],
  },
  {
    id: "dev-close",
    n: 41,
    title: "Devonshire 6: The Video Walk, the Ask and the Follow-Up",
    who: "Any agent on a listing appointment",
    minutes: 4,
    video: "vid-dev-close",
    summary:
      "We didn't leave with 'we'll be in touch.' We filmed every fix, promised a written plan, and started the search for the next home.",
    tags: "devonshire video walk repair list follow up next step close ask happily uncomfortable lofty listing appointment",
    sections: [
      {
        h: "The video walk (25 minutes)",
        items: [
          "'I want to do a quick video so I can map out what needs to be done.' Walk every room, inside and out, filming.",
          "What we caught at Devonshire: drywall and ceiling cracks, a cracked window seal, baseboards to replace, a missing furnace cover, the sump pit lid, cleaning, and straightening outside. All handyman-level.",
          "Say what doesn't need doing too. Owners relax when the list is short and specific.",
        ],
      },
      {
        h: "The ask",
        items: [
          "'We're going to move as fast as you want to move.'",
          "'I'll write you a big note on what we should do and how to present the house, and we'll review it together.'",
          "Set the next meeting date before you leave.",
          "Set expectations for offers now: 'A good deal is when everyone's happily uncomfortable. Not everyone gets everything they want.'",
        ],
      },
      {
        h: "Within 24 hours",
        items: [
          "Send the written repair and prep list from your video. Cris can format it: use a Marketing request.",
          "Text the seller page link so the family can see it too. The panel on My requests shows when it's opened.",
          "Start the next-home search, and introduce a lender if they need a bridge loan or equity line.",
          "Log everything in Lofty.",
        ],
        links: [
          { label: "Forms (Marketing request)", to: "/forms" },
          { label: "My requests", to: "/requests" },
        ],
      },
    ],
  },
  // <<< devonshire-case-study
];
