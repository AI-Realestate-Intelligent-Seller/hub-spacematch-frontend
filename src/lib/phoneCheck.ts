/** A message when a typed phone number can't be called back (no area code, a digit missing). Empty is fine. */
export const phoneProblem = (v: string | undefined) =>
  v?.trim() && v.replace(/\D/g, "").length < 10 ? "Please check your phone number. It needs the area code and all 10 digits." : "";
