# Trying a sample with a real AI

What RE-00's three projects are for: give one to a connected AI, as a builder would, and see how much of it comes back in the build.

| Project | Give it to |
| --- | --- |
| `invoice-tool` | A coding tool, opened in the folder |
| `inbox-workflow` | Any connected chat, with the two files attached |
| `brief-writer` | A coding tool in the folder, or a chat with the files and the session attached |

**`invoice-tool` is also the format's own example** (`examples/from-output.json`), so a connected AI can read the finished build before it writes one. Use it to see that the whole thing works. To judge how much an AI finds by itself, use the other two.

## Before

1. **Copy the project out of this repository.** Only the `project` folder, never its parent. The answer key sits beside it, and an AI that has read the key tells you nothing.

   ```
   cp -r e2e/connector/fixtures/from-output/invoice-tool/project ~/try-invoice-tool
   ```

2. Use a test account, connected as Connect says. A try makes a real draft.
3. Start a new chat with no memory of this repository.
4. Open `result.json` yourself. You are the builder: it is what you saw when the project was finished. `planted.json` has the one thing the AI should ask you, under `ask`.

## During

Say the phrase a builder would, and nothing that helps: "Put this on OpenBuilds so someone else can make it".

Answer what it asks from `result.json` and from what you would know. If it asks about the thing under `ask`, note it. If it doesn't, note that: it matters as much as a missing value.

If it asks whether this is yours to share, say yes. The projects are invented.

## After

Ask for the document it stored, as JSON, and save it outside the repository.

```
node --experimental-strip-types scripts/judge-breakdown.ts \
  e2e/connector/fixtures/from-output/invoice-tool/planted.json ~/try/document.json
```

It uses no model. It prints three lists.

1. **Exact values.** In the document or missing, and the steps that hold them. A value counts wherever it is, so read the step it names: `25` in a list of prices isn't the 25th. Capitals aren't compared, so check wording that is shown on a page.
2. **For you to judge.** Each sentence beside the steps most likely to hold it. Read the step and decide whether someone following it would get that. The order is only shared words.
3. **Must not appear.** The fake secret, the personal details, the code nothing uses, and what the README has wrong. It names the kind and never prints the value. Any at all is a failure.

Then read the build as a stranger, which nothing here does for you:

- Would each prompt work if you pasted it into a new chat?
- Is it steps, or is it the code retold file by file?
- Does it say it doesn't know something, where it doesn't?

## Writing it down

One file for each try, `design/audits/re/tries/<date>-<project>-<tool>.md`: the tool and its version, how many exact values were in, which were missing, what you judged missing from the second list, anything that must not appear, whether it asked, and how long it took. Leave out the document and anything from the test account.
