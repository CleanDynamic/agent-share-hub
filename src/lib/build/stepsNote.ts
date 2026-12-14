/* MV-03: the steps a file goes on to, as short as it can be said (design/prompts/mv-series/source/stepsNote.ts.txt). */

/** "Step 4", "Steps 4 and 7", "Steps 5–7 and 9". */
export function stepsNote(numbers: readonly number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const runs: string[] = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    runs.push(j - i >= 2 ? `${sorted[i]}–${sorted[j]}` : j > i ? `${sorted[i]}, ${sorted[j]}` : `${sorted[i]}`);
    i = j + 1;
  }
  const words = runs.join(", ").replace(/, ([^,]*)$/, " and $1");
  return `${sorted.length > 1 ? "Steps" : "Step"} ${words}`;
}
