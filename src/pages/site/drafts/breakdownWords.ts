/* RE-08: the few words Drafts itself says about a breakdown, apart from the ones the opened view needs, which load with it. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-GB")} ${n === 1 ? one : many}`;

export const rowCounts = {
  questions: (n: number) => plural(n, "question"),
  details: (n: number) => plural(n, "detail"),
} as const;
