# mcgregor.codes

Ian McGregor’s personal website and project archive, retaining the original gallery, centered navigation, monochrome labels, and highlighted text. Static HTML and CSS, generated with Node.js. No framework, external fonts, CMS, environment variables, or dependency installation is required. A small progressive enhancement script restores the looping videos and 350 ms page fades; content and navigation work without it.

## Develop

Use Node.js 22 or later.

```sh
npm start
```

Open `http://127.0.0.1:4173`. Content, asset, and page-template edits rebuild automatically; refresh the browser to view changes. Each rebuild loads the current templates in a fresh Node process. To use another port, run `PORT=4174 npm start`. Restart the server after editing `scripts/preview.mjs` itself. A preview-only responsive frame is available at `/__preview__/responsive?width=390&path=/about/`; it is never included in the published build.

```sh
npm test
npm run test:preview
npm run build
```

The checks verify all pages, internal links and media, the original 42 URLs, page metadata, accessible media controls, and content exclusions. The preview regression test uses an isolated temporary copy to check that template edits survive subsequent content and asset rebuilds. The build writes only public HTML and assets to `dist/`, without network access. The preview serves a real 404 response for missing pages and supports video seeking.

## For agents and contributors

- This repository is public. Keep credentials, private documents, and temporary exports out of Git; preserve the existing ignore rules.
- Edit source files, not generated files in `dist/`.
- Keep the build self-contained and free of npm dependencies or CMS access unless a change is requested.
- Run `npm test` for site changes, and `npm run test:preview` when changing the build or preview scripts. Check affected pages in the local preview.

## Edit

- `content/profile.json`: introduction, current role, recent work, biography, and contact links.
- `content/projects.json`: project descriptions, existing URL slugs, media, and verified destination links. `sourceImage`, `sourceVideo`, and `originalWebsite` preserve public provenance; the build does not render them as links. Set `website` only for a useful, checked destination.
- `content/legacy-paths.json`: the original published sitemap, retained as a URL-preservation check.
- `scripts/build.mjs`: page templates and metadata.
- `assets/site.css`: responsive layout, typography, focus styles, and reduced-motion support.
- `assets/media/`: local images and project videos. Project cards use small responsive images. Looping videos load as they enter the viewport, stay muted, pause offscreen, and respect reduced-motion preferences. Keyboard controls allow pausing the previews; project videos retain native controls without JavaScript.

The `sourceYear` values preserve the old CMS metadata; project dates are omitted from public copy until verified. Teamflow likewise has no inferred dates. The profile uses the current Senior Software Engineering Manager title at Lindy, without inferring historical title-transition dates.

## Hosting

Production is [mcgregor.codes](https://mcgregor.codes/), hosted on Netlify and connected to this repository through the Netlify GitHub App. **Pushes and merges to `master` deploy and publish automatically.** Use the existing Netlify project and custom domain.

`netlify.toml` specifies Node.js 22, the `npm run build` command, and the `dist` publish directory. Each route has its own HTML file; do not add an SPA fallback. Missing routes should return `404.html` with a 404 status.

After deploying, confirm the expected commit is published in Netlify and check the live pages. If a build fails while cloning the repository, check the Netlify GitHub App's access to `ianmcgregor/mcgregor.codes` before changing the site code.
