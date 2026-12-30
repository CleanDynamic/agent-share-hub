const WAIT_MS = 5_000;

/** Tries, then twice more with 5 seconds between. The last failure is the one thrown. */
export async function twiceMore<T>(work: () => Promise<T>, wait = WAIT_MS): Promise<T> {
  for (let left = 2; ; left -= 1) {
    try {
      return await work();
    } catch (error) {
      if (left === 0) throw error;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}
