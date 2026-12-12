import type { Offer, Tool, Stage } from "@/shared/contract";

export const pkr = (n: number) => "Rs " + n.toLocaleString("en-US");

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Karachi",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export const pkt = (iso: string) => timeFmt.format(new Date(iso)) + " PKT";

export const seconds = (ms: number) => (ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " s");

export const stockText: Record<NonNullable<Offer["stock"]["value"]>, string> = {
  in_stock: "In stock",
  out_of_stock: "Out of stock",
  limited: "Limited stock",
  call_to_confirm: "Seller asks buyers to call and confirm stock",
};

export const authText: Record<NonNullable<Offer["authorization"]["value"]>, string> = {
  authorized: "Authorized dealer",
  claimed_only: "Says it is an authorized dealer. Not independently verified.",
  not_authorized: "Not an authorized dealer",
};

export const priceKindText: Record<NonNullable<Offer["priceKind"]["value"]>, string> = {
  cash: "Cash price",
  sale: "Sale price",
  installment: "Installment price",
  unclear: "Price type unclear",
};

export const toolText: Record<Tool, string> = {
  scrape: "Read page",
  structured_scrape: "Read product details",
  search: "Search the web",
  map: "Scan store catalogue",
  answers: "Research specifications",
  policy: "Read price-match policy",
  fixture: "Saved example",
};

export const stages: { id: Stage; label: string }[] = [
  { id: "read", label: "Read both listings" },
  { id: "compare", label: "Compare models" },
  { id: "discover", label: "Look for alternatives" },
  { id: "verify", label: "Verify candidates" },
  { id: "review", label: "Check the policy" },
];

export const fieldText: Record<string, string> = {
  title: "Product title",
  brand: "Brand",
  modelRaw: "Model code",
  modelNormalized: "Model code",
  sizeInches: "Screen size",
  pricePkr: "Price",
  priceKind: "Price type",
  stock: "Availability",
  authorization: "Dealer status",
  color: "Colour",
  features: "Features",
  exclusions: "Exclusions",
};

export const fieldLabel = (field: string) =>
  fieldText[field] ?? (field.startsWith("policy.") ? "Store policy" : field);
