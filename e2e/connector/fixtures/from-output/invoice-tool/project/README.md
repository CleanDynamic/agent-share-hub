# Invoice desk

Drop an invoice on the page and it becomes a row in our sheet.

## Running it

1. Copy `settings.example` to `.env` and fill it in.
2. `npm start`, then open http://localhost:4310.

`npm run demo` reads the four sample invoices with saved answers, so it needs no keys.

## Good to know

- PDFs, PNGs and JPGs.
- If a read fails it is tried five times, ten seconds apart.
- Credit notes come out as negative amounts.
- The sheet needs the script in `sheet/Code.gs`. Paste it into Extensions, Apps Script, and deploy it as a web app.
