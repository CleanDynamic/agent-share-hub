# The artifact page

One static page that runs a build's HTML artifact, on an address that is not OpenBuilds's. An artifact is somebody else's code: run from OpenBuilds's own address it could read the reader's sign-in.

To turn it on:

1. In Netlify, add a second site from this repository, with the base directory `artifact-frame`. It has no build command.
2. In the OpenBuilds site's settings, set `VITE_ARTIFACT_FRAME_URL` to the new site's https address, and deploy.

Until then the output viewer shows an artifact's picture, or its file card, with Download.

The policy in `netlify.toml` names the addresses that may frame the page. If OpenBuilds gains another address, add it to `frame-ancestors`.
An artifact that loads a library or a font from another site runs without it: the page fetches nothing.
