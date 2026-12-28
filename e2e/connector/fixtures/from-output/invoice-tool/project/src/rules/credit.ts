/** A page headed "Credit note" is money back: every amount is negative, however it is printed. */
export const signed = (pence: number | null, creditNote: boolean): number | null =>
  pence === null ? null : creditNote ? -Math.abs(pence) : pence;
