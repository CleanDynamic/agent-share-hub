# WD-14 before: code for readers

Plan. Today a code piece's window shows a code preview and "Generated with"; tiles show code lines. The plan:

1. One `CodeView` computed from the tree (`src/lib/build/codeReader.ts`), attached to code steps, with one function (`codeLineOf`) that writes the mono line for the tile and the window.
2. `CodeReader` body for the reader window: line, gaps, ask, Changes/Resulting code, Made by, Changed after the AI wrote it?, Versions, rows, Outputs; not shared shows purpose and reason with no Copy.
3. Tiles: code prompt tile with type line, title and one mono line; sent code as an inner tile with the same line; made and hand-written code as tabs, one colour across versions of one file.
4. Every other place uses `codeRoleOf` and the same words: readerFacts, tileSections, mapInside, postRefs, portable (Download), rebuild (Δ lines), readerSteps (What you need), buildFileImport.
5. Film Steps 3, 4 and 6 on List and Map and each window at 1440, 1180, 900 and 390 in both themes.
