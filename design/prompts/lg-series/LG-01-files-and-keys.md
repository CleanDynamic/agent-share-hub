# LG-01: the files and their keys

Branch `lg-01-files`. Pull request title: **LG-01 logo files and keys**.

## Part 1: the files

Copy `design/reference/logos/files/*.svg` into `src/assets/tool-logos/`, keeping each name. Then:
- check each file has a `viewBox`;
- drop any script, foreign object or external reference, and list what you dropped;
- add `LICENCES.md` from `logos.csv`.

## Part 2: the keys

**`LOGO_KEYS`.** Add every new key in `logos.csv`'s `logo` column:
- the 83 file keys;
- the pack keys not yet listed, such as `muse-color`, `typesafeai`, `alibaba-color`, `langchain-color`, `mistral-color`, `huggingface-color`, `stability-color`, `aws-color`, `googlecloud-color` and `azure-color`.

Group them with a short comment each.

**`ModelMark`.** It imports each new key's file with `?no-inline`. A `-mono` file draws as a mask over `currentColor`; every other file draws as an image, unaltered.

## Checks

- **Unit tests:**
  - every key in `LOGO_KEYS` resolves to a file;
  - no file is imported outside `ModelMark`;
  - a `-mono` file draws as a mask.
- **`npm run build`:** the inlined set is unchanged, and the new files ship as their own assets.
