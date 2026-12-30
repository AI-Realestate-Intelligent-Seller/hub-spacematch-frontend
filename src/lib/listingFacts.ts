// Launch desk: property facts for the office's MLS + Top Agent Network sheet.
// The backend keeps its own copy in src/shared/launch-steps.ts.
export const FACT_FIELDS: { key: string; label: string; ph: string; wide?: boolean }[] = [
  { key: "propertyType", label: "Property type", ph: "Detached single family" },
  { key: "beds", label: "Bedrooms", ph: "4" },
  { key: "bathsFull", label: "Full baths", ph: "3" },
  { key: "bathsHalf", label: "Half baths", ph: "1" },
  { key: "sqft", label: "Square feet", ph: "3,850" },
  { key: "yearBuilt", label: "Year built", ph: "1998" },
  { key: "lotSize", label: "Lot size", ph: "0.52 acres" },
  { key: "pin", label: "PIN (tax ID)", ph: "16-07-..." },
  { key: "taxes", label: "Taxes (amount + year)", ph: "$24,310 (2025)" },
  { key: "hoa", label: "HOA / assessments", ph: "None" },
  { key: "parking", label: "Garage / parking", ph: "3-car attached" },
  { key: "basement", label: "Basement", ph: "Finished, walkout" },
  { key: "schools", label: "Schools (elem / middle / high)", ph: "Cherokee / Deer Path / Lake Forest HS", wide: true },
  { key: "features", label: "Key features and updates", ph: "New kitchen 2023, primary suite on main, pool", wide: true },
  { key: "showing", label: "Showing instructions (agents only)", ph: "ShowingTime, 1 hr notice, seller leaves", wide: true },
  { key: "possession", label: "Possession", ph: "Closing / 30 days" },
];
