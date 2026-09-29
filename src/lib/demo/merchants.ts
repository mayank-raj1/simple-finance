import { DEFAULT_CATEGORIES } from "@/lib/data/defaultCategories";

/**
 * Deterministic category ids, identical to `categoryService` default seeding
 * (`default-${classification}-${type}-${slug}`), so demo data lines up with the app's
 * own default-category logic.
 */
export type DemoCategoryName = (typeof DEFAULT_CATEGORIES)[number]["name"];

function slugifyCategoryKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function demoCategoryId(name: DemoCategoryName | string): string {
  const category = DEFAULT_CATEGORIES.find((item) => item.name === name);
  if (!category) {
    throw new Error(`Unknown demo category "${name}".`);
  }
  return `default-${category.classification}-${category.type}-${slugifyCategoryKey(category.name)}`;
}

export function demoCategory(name: DemoCategoryName | string) {
  const category = DEFAULT_CATEGORIES.find((item) => item.name === name);
  if (!category) {
    throw new Error(`Unknown demo category "${name}".`);
  }
  return { id: demoCategoryId(name), name: category.name, color: category.color };
}

export interface DemoMerchant {
  /** Clean display name, as the AI merchant cleanup would produce. */
  cleanedName: string;
  /** Bank-statement style raw descriptions (one is picked per transaction). */
  rawDescriptions: string[];
  /** Case-insensitive matcher used by the scripted AI for unseen raw descriptions. */
  match: RegExp;
  category: string;
  type?: "income" | "expense";
}

/** Merchants used for seeded history and recognised by the scripted AI pipeline. */
export const DEMO_MERCHANTS: Record<string, DemoMerchant> = {
  heb: {
    cleanedName: "H-E-B",
    rawDescriptions: ["H-E-B #612 AUSTIN TX", "HEB ONLINE #0453 AUSTIN TX"],
    match: /\bh-?e-?b\b/i,
    category: "Groceries",
  },
  traderJoes: {
    cleanedName: "Trader Joe's",
    rawDescriptions: ["TRADER JOE S #214 AUSTIN TX"],
    match: /trader\s*joe/i,
    category: "Groceries",
  },
  wholeFoods: {
    cleanedName: "Whole Foods Market",
    rawDescriptions: ["WHOLEFDS LMR 10234 AUSTIN TX", "WHOLE FOODS MKT #1023"],
    match: /whole\s*f(oo)?ds|wholefds/i,
    category: "Groceries",
  },
  chipotle: {
    cleanedName: "Chipotle",
    rawDescriptions: ["CHIPOTLE 2291 AUSTIN TX", "CHIPOTLE ONLINE 1182"],
    match: /chipotle/i,
    category: "Dining Out",
  },
  torchys: {
    cleanedName: "Torchy's Tacos",
    rawDescriptions: ["TST* TORCHYS TACOS SOUTH AUSTIN TX"],
    match: /torchy/i,
    category: "Dining Out",
  },
  sweetgreen: {
    cleanedName: "Sweetgreen",
    rawDescriptions: ["SWEETGREEN DOMAIN AUSTIN TX"],
    match: /sweetgreen/i,
    category: "Dining Out",
  },
  uchi: {
    cleanedName: "Uchi",
    rawDescriptions: ["UCHI AUSTIN 0019 AUSTIN TX"],
    match: /\buchi\b/i,
    category: "Dining Out",
  },
  doordash: {
    cleanedName: "DoorDash",
    rawDescriptions: ["DD *DOORDASH SUSHIZEN", "DD *DOORDASH PHOLIC", "DOORDASH*THAI KUN"],
    match: /doordash|\bdd \*/i,
    category: "Dining Out",
  },
  starbucks: {
    cleanedName: "Starbucks",
    rawDescriptions: ["STARBUCKS STORE 12345 AUSTIN TX", "STARBUCKS 800-782-7282"],
    match: /starbucks/i,
    category: "Dining Out",
  },
  meritCoffee: {
    cleanedName: "Merit Coffee",
    rawDescriptions: ["SQ *MERIT COFFEE AUSTIN TX"],
    match: /merit\s*coffee/i,
    category: "Dining Out",
  },
  uber: {
    cleanedName: "Uber",
    rawDescriptions: ["UBER *TRIP HELP.UBER.COM", "UBER *TRIP 8005928996"],
    match: /uber\s*\*?\s*trip|help\.uber/i,
    category: "Transportation",
  },
  lyft: {
    cleanedName: "Lyft",
    rawDescriptions: ["LYFT *RIDE THU 8PM", "LYFT *RIDE SAT 11PM"],
    match: /\blyft\b/i,
    category: "Transportation",
  },
  shell: {
    cleanedName: "Shell",
    rawDescriptions: ["SHELL OIL 57444221 AUSTIN TX"],
    match: /\bshell\b/i,
    category: "Transportation",
  },
  capMetro: {
    cleanedName: "CapMetro",
    rawDescriptions: ["CAPMETRO MOBILE TICKET AUSTIN"],
    match: /capmetro/i,
    category: "Transportation",
  },
  amazon: {
    cleanedName: "Amazon",
    rawDescriptions: ["AMZN MKTP US*2K4T81PL3", "AMAZON.COM*RT5Y21AB2 AMZN.COM/BILL", "AMZN MKTP US*HX0G77ZQ1"],
    match: /^(?!.*refund).*(amzn|amazon\.com|amazon mktp)/i,
    category: "Shopping",
  },
  target: {
    cleanedName: "Target",
    rawDescriptions: ["TARGET 00018275 AUSTIN TX"],
    match: /\btarget\b/i,
    category: "Shopping",
  },
  uniqlo: {
    cleanedName: "Uniqlo",
    rawDescriptions: ["UNIQLO BARTON CREEK AUSTIN TX"],
    match: /uniqlo/i,
    category: "Shopping",
  },
  rei: {
    cleanedName: "REI",
    rawDescriptions: ["REI #58 AUSTIN TX"],
    match: /\brei\b/i,
    category: "Shopping",
  },
  amc: {
    cleanedName: "AMC Theatres",
    rawDescriptions: ["AMC 6205 ONLINE AUSTIN"],
    match: /\bamc\b/i,
    category: "Entertainment",
  },
  steam: {
    cleanedName: "Steam",
    rawDescriptions: ["STEAMGAMES.COM 4259522985"],
    match: /steam\s*games|steampowered/i,
    category: "Entertainment",
  },
  ticketmaster: {
    cleanedName: "Ticketmaster",
    rawDescriptions: ["TICKETMASTER*MOODY CENTER"],
    match: /ticketmaster/i,
    category: "Entertainment",
  },
  austinEnergy: {
    cleanedName: "Austin Energy",
    rawDescriptions: ["CITY OF AUSTIN UTIL PMT"],
    match: /city of austin|austin energy/i,
    category: "Utilities",
  },
  texasGas: {
    cleanedName: "Texas Gas Service",
    rawDescriptions: ["TEXAS GAS SERVICE WEB PMT"],
    match: /texas gas/i,
    category: "Utilities",
  },
  cvs: {
    cleanedName: "CVS Pharmacy",
    rawDescriptions: ["CVS/PHARMACY #07741 AUSTIN TX"],
    match: /\bcvs\b/i,
    category: "Healthcare",
  },
  oneMedical: {
    cleanedName: "One Medical",
    rawDescriptions: ["ONE MEDICAL COPAY SAN FRANCISCO CA"],
    match: /one\s*medical/i,
    category: "Healthcare",
  },
  barber: {
    cleanedName: "Birds Barbershop",
    rawDescriptions: ["SQ *BIRDS BARBERSHOP AUSTIN TX"],
    match: /barber/i,
    category: "Personal Care",
  },
  sephora: {
    cleanedName: "Sephora",
    rawDescriptions: ["SEPHORA #1123 AUSTIN TX"],
    match: /sephora/i,
    category: "Personal Care",
  },
  udemy: {
    cleanedName: "Udemy",
    rawDescriptions: ["UDEMY ONLINE COURSES"],
    match: /udemy|coursera/i,
    category: "Education",
  },
  delta: {
    cleanedName: "Delta Air Lines",
    rawDescriptions: ["DELTA AIR 0062347812944"],
    match: /delta\s*air/i,
    category: "Travel",
  },
  airbnb: {
    cleanedName: "Airbnb",
    rawDescriptions: ["AIRBNB * HMQ2P4ZXYR"],
    match: /airbnb/i,
    category: "Travel",
  },
  marriott: {
    cleanedName: "Marriott",
    rawDescriptions: ["MARRIOTT DENVER DOWNTOWN"],
    match: /marriott|hilton|hyatt/i,
    category: "Travel",
  },
  goFundMe: {
    cleanedName: "GoFundMe",
    rawDescriptions: ["GOFUNDME *FOR MAYA"],
    match: /gofundme/i,
    category: "Gifts & Donations",
  },
  etsy: {
    cleanedName: "Etsy",
    rawDescriptions: ["ETSY.COM - HANDMADEGOODS"],
    match: /etsy/i,
    category: "Gifts & Donations",
  },
  lateFee: {
    cleanedName: "Late Payment Fee",
    rawDescriptions: ["LATE FEE - PAYMENT DUE"],
    match: /late fee/i,
    category: "Fees & Charges",
  },
  atmFee: {
    cleanedName: "ATM Fee",
    rawDescriptions: ["NON-WF ATM FEE"],
    match: /atm fee/i,
    category: "Fees & Charges",
  },
  // Recurring / income merchants (referenced by recurring schedules).
  payroll: {
    cleanedName: "Northwind Labs Payroll",
    rawDescriptions: ["NORTHWIND LABS DIR DEP PPD"],
    match: /northwind|payroll|dir dep/i,
    category: "Salary",
    type: "income",
  },
  upwork: {
    cleanedName: "Upwork",
    rawDescriptions: ["UPWORK ESCROW INC PAYMENT"],
    match: /upwork|fiverr|freelance/i,
    category: "Freelance",
    type: "income",
  },
  amazonRefund: {
    cleanedName: "Amazon Refund",
    rawDescriptions: ["AMZN MKTP US REFUND"],
    match: /refund/i,
    category: "Refunds",
    type: "income",
  },
  interest: {
    cleanedName: "Ally Bank Interest",
    rawDescriptions: ["ALLY BANK INTEREST PAID"],
    match: /interest paid|dividend/i,
    category: "Investments",
    type: "income",
  },
  netflix: {
    cleanedName: "Netflix",
    rawDescriptions: ["NETFLIX.COM LOS GATOS CA"],
    match: /netflix/i,
    category: "Subscriptions",
  },
  spotify: {
    cleanedName: "Spotify",
    rawDescriptions: ["SPOTIFY USA 877-778-1161"],
    match: /spotify/i,
    category: "Subscriptions",
  },
  icloud: {
    cleanedName: "Apple iCloud",
    rawDescriptions: ["APPLE.COM/BILL ICLOUD"],
    match: /apple\.com\/bill|icloud/i,
    category: "Subscriptions",
  },
  equinox: {
    cleanedName: "Equinox",
    rawDescriptions: ["EQUINOX AUSTIN MEMBERSHIP"],
    match: /equinox|gym|fitness/i,
    category: "Subscriptions",
  },
  rent: {
    cleanedName: "Maple Street Apartments",
    rawDescriptions: ["MAPLE ST APTS ONLINE PMT"],
    match: /maple st|apartments|\brent\b/i,
    category: "Rent/Mortgage",
  },
  verizon: {
    cleanedName: "Verizon",
    rawDescriptions: ["VZWRLSS*APOCC VISB"],
    match: /verizon|vzwrlss/i,
    category: "Phone/Internet",
  },
  googleFiber: {
    cleanedName: "Google Fiber",
    rawDescriptions: ["GOOGLE *FIBER AUSTIN"],
    match: /fiber/i,
    category: "Phone/Internet",
  },
  geico: {
    cleanedName: "GEICO",
    rawDescriptions: ["GEICO *AUTO 800-841-3000"],
    match: /geico|insurance|lemonade/i,
    category: "Insurance",
  },
  nelnet: {
    cleanedName: "Nelnet Student Loan",
    rawDescriptions: ["NELNET STUDENT LOAN PMT"],
    match: /nelnet|student loan/i,
    category: "Loan Payment",
  },
  vanguard: {
    cleanedName: "Vanguard",
    rawDescriptions: ["VANGUARD BUY INVESTMENT"],
    match: /vanguard|fidelity|schwab/i,
    category: "Investment",
  },
  allySavings: {
    cleanedName: "Ally Savings Transfer",
    rawDescriptions: ["ONLINE TRANSFER TO ALLY SAVINGS"],
    match: /transfer to .*savings|ally savings/i,
    category: "Savings Transfer",
  },
  hulu: {
    cleanedName: "Hulu",
    rawDescriptions: ["HULU 877-8244858"],
    match: /\bhulu\b/i,
    category: "Subscriptions",
  },
};

export type DemoMerchantKey = keyof typeof DEMO_MERCHANTS;

export function findDemoMerchant(rawDescription: string): DemoMerchant | null {
  for (const merchant of Object.values(DEMO_MERCHANTS)) {
    if (merchant.match.test(rawDescription)) {
      return merchant;
    }
  }
  return null;
}
