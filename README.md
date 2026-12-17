# Mangoa

Mangoa is a Chrome extension that saves manga chapters as a single PDF or a ZIP of numbered images for offline reading.

[Download the extension](https://github.com/Tharunkunamalla/mangoa/raw/main/docs/mangoa.zip) · [Try a sample chapter](https://mangoa-jade.vercel.app/#demo) · [Report an issue](https://mangoa-jade.vercel.app/#report)

[![Mangoa homepage with the black cat mascot and the Download extension button](screenshots/homepage.png)](https://mangoa-jade.vercel.app/)

## Install in desktop Chrome 116+

1. Extract the ZIP into a permanent folder.
2. Go to `chrome://extensions`, enable Developer mode, click **Load unpacked** and select the folder containing manifest.json.
3. Open a chapter and click Mangoa. Keep the tab active during automatic scrolling. Mangoa returns to the starting scroll position after scanning. Stop ends the scan early. Scans time out after three minutes.
4. Check the thumbnails, deselect unrelated images, choose PDF or ZIP and download. Keep the panel open until the download starts.

**Seeing only a few images?** Some readers store a chapter as long strips. Leave **Split long strips into shorter PDF pages** enabled to turn each tall image into several pages.

## Read offline

Save the PDF to your phone before you leave home so you can keep reading when the signal drops.

![Three-panel comic showing a reader losing signal on a train, remembering the chapter saved at home, and finishing it offline](screenshots/offline-reading.png)

## Updates

Starting with v1.0.7, Mangoa checks for new releases when the panel opens and every six hours while it stays open. Click **Update available**, extract the ZIP into your existing Mangoa folder, then click **Reload** on Mangoa at `chrome://extensions`.

## Reader compatibility

Use only with content you have permission to save. Mangoa scans the current document in DOM order and removes duplicate URLs. It cannot guarantee completeness. It does not navigate to other pages or support canvas, frames, virtualized readers or protected images. A site may block image requests. Large chapters can exceed browser memory.

## Permissions and privacy

The toolbar action grants active tab access. Scripting reads the title and candidate image URLs. The side panel previews images directly from their hosts and requests optional host access for downloads. Chrome may retain grants until revoked. Export requests omit credentials. Files are generated in memory without a backend or analytics. ZIP preserves common raster formats. PDF converts non-JPEG images to JPEG.

## Development

Use Node 22.21+ and npm. Run `npm ci`, then `npm run dev` for the website. Run `npm run build` to regenerate the static site in docs and docs/mangoa.zip. Extract the new archive and reload the unpacked extension after changes.

Run `npm test` after building with Chrome installed. Tests use the website demo and a synthetic reader fixture. Test the toolbar, host prompts and real reader compatibility manually in Chrome.

The webpage can be served from main /docs on GitHub Pages. Fonts are bundled with their licenses.
