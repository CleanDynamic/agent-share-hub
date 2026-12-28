/** The file's name and what happened. Never what is on the invoice. */
export const log = (file: string, what: string): void => console.log(`${new Date().toISOString()} ${file}: ${what}`);
