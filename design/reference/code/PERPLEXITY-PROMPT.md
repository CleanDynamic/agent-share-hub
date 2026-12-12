I need deep research to decide how a "code" step should be recorded on a website where people share how they built something with AI. The question: is a code editor box, plus three optional fields, the right way for a builder to record code a step produced, or should the window be built around something else? Please research it thoroughly and cite every claim.

## The product

OpenBuilds (openbuilds.ai) is a community site where people post a "build": the prompts, tools, models, files and outputs they used to make something with AI, in order, grouped into sessions. A session is one conversation in one harness (Claude Code, Cursor, ChatGPT, Codex and others). A session holds numbered steps.

Readers go to a build to understand it, copy pieces of it into their own harness, rebuild it with changes and credit, comment on it, and suggest edits to single steps. A build is shared work, not a claim to be verified. The platform never runs shared code; readers run things in their own harness. Everything a builder posts is scanned for keys, tokens and passwords before it goes public.

Each step is a tile on a list and a map, and opens a window. Builders fill the window in; readers see it read-only. Files a step makes or takes in appear as small tabs on the tile's edges. The same file shows as Inputs and Outputs rows inside the window.

## What the code window is today

A code step records "source code produced in this step, as it was used". The builder sees:

- **Code (required):** a monospace editor with a numbered gutter, where Tab inserts two spaces. A line count is shown in the section heading. Up to 100,000 characters.
- **Upload files:** text files only (.ts, .tsx, .js, .py, .sql, .json, .yml, .sh, .html, .css, .md, .toml and similar). Each file becomes a separate step, named by its path. Anything not text, or over 100,000 characters, is refused.
- **Language:** a menu of TypeScript, TSX, JavaScript, JSX, Python, SQL, JSON, YAML, Bash, HTML, CSS and Other. It is guessed from the text and marked "Worked out from the text" until the builder picks one; a file extension overrides the guess.
- **Optional details:**
  - **File path:** up to 120 characters.
  - **Generated with:** the harness or tool that wrote the code, and its model.

The tile shows the first lines of the code as a preview.

There is no field for:
- what the code does or why it was written
- whether it is a whole file, part of a file or a change to an existing file (a diff)
- what it depends on or how to run it
- what happened when it ran
- its licence
- whether a person edited the generated code before using it
- which repository or commit it ended up in

A separate step kind already records a GitHub repository: its URL, ownership, licence, pinned version, path, key files and how to use it.

We have just redesigned the dataset window after the same kind of research. The finding was that a single text box loses the facts a rebuilder needs, while a long form loses builders. The answer was a source-led hybrid:
- where the data came from
- one plain question for what it is and how it was used
- facts read automatically from the file, marked as such
- a few rows that each show a value or a state (Not recorded, Unknown, Not applicable, Not shared)

Optional sections that are still empty can be hidden with one button. Once filled, they move up with the required ones. I want the same rigour for code.

## What I want researched

1. **How code is recorded and shared elsewhere, field by field.** Compare GitHub Gists, GitHub's file and commit views, CodePen, CodeSandbox and StackBlitz, Replit, Observable, Jupyter and Kaggle notebooks, Hugging Face Spaces, Papers with Code, Stack Overflow answers, and prompt- or agent-sharing sites that show generated code. For each, say what they record about a code snippet beyond the text itself. Examples: a title, a description, language, file name, dependencies, run command, environment or runtime version, output, licence, fork or remix source, version history.

2. **Standards for describing code and its origin.** Cover what CodeMeta, the Citation File Format, SPDX licence identifiers, Software Heritage identifiers (SWHIDs), the Software Bill of Materials formats (SPDX, CycloneDX), and research-software reproducibility guidance (for example the FAIR4RS principles and journal code-availability policies) ask people to record. Which of those fields matter for one snippet in a shared build, rather than a whole software package?

3. **Recording AI-generated code.** What do current practices and research say about recording that code was written by an AI model, and how? Look at:
   - attribution such as Git "Co-authored-by" trailers
   - harness-written commit messages and policies from open-source projects on AI contributions
   - provenance proposals
   - research on whether people edit generated code before using it

   Is it useful to record "as generated" against "edited by me", or the prompt that produced the code? What evidence is there that readers trust or reuse generated code differently when they know this?

4. **Snippet, whole file or diff.** When people share code that changed an existing project, do readers understand it better as the full new file, the changed part, or a diff? What do code review tools and the research on code review and code comprehension say? How do sharing sites show a change to code that already existed in an earlier step?

5. **What a reader needs to reuse a snippet.** Is there research or practitioner evidence on why shared snippets fail to work when copied (missing imports, dependencies, versions, environment, context), and on which small set of facts prevents most failures? Studies of Stack Overflow snippet reuse and of notebook reproducibility are relevant here.

6. **What can be read automatically from the text.** Without running anything, which facts can be reliably worked out from the code alone? For example: language, imports and dependencies, entry points, secrets that need removing, licence headers, line count, which file it probably belongs in. What do language detectors such as GitHub Linguist achieve, and where do they get it wrong?

7. **Is a text box the right core at all?** Compare these options for how a builder should record code in a step:
   - (a) one editor box with optional fields, as today
   - (b) source-led, like the dataset: pasted, uploaded, taken from an earlier step's output, or linked to a file at a commit in a repository
   - (c) a short required "what it does" line plus the code
   - (d) a diff-first view when the code changes a file from an earlier step

   What do usability research and comparable products suggest about each, for builders who range from non-programmers using AI to experienced developers?

8. **Privacy and safety.** Builders paste real code that can contain keys, internal URLs, customer data or proprietary logic. What do sharing platforms do: secret scanning, redaction, private snippets, partial sharing? What would let a builder record that code existed and what it did without publishing all of it, as "Record without sharing data" does for datasets?

## What I need back

- A recommendation for the code window's structure: the required parts, the optional details grouped into a few sections, and for each detail whether the builder types it, it is read from the code, or it comes from another step. Say which details need the four states (Not recorded, Unknown, Not applicable, Not shared).
- The smallest window that still lets a reader reuse the code: what must be required, and why.
- How the code window should relate to the existing repository step and to files passed between steps, so the same code isn't recorded twice.
- How a "code" tile should summarise the step in two short lines.
- Plain wording for every label and question, in British English, with no jargon a non-programmer wouldn't know. Wherever jargon is unavoidable, put a plain word beside it.
- Where the evidence is weak or conflicting, say so plainly instead of smoothing it over.
- Cite sources for every claim, preferring documentation, standards and peer-reviewed research over blog posts.
