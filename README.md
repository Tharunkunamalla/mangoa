# Mangoa

A React side panel for saving image-based manga chapters as a single PDF or a ZIP of numbered images.

[Download the extension](https://github.com/Tharunkunamalla/mangoa/raw/main/docs/mangoa.zip)

## Install in desktop Chrome 116+

1. Extract the ZIP into a permanent folder.
2. Go to `chrome://extensions`, enable Developer mode, click **Load unpacked** and select the folder containing manifest.json.
3. Open a chapter and click Mangoa. Keep the tab active during automatic scrolling. Mangoa returns to the starting scroll position after scanning. Stop ends the scan early. Scans time out after three minutes.
4. Check the page count and thumbnails, deselect unrelated images, choose PDF or ZIP and download. Keep the panel open until the download starts.

Use only with content you have permission to save. Mangoa scans the current document in DOM order and removes duplicate URLs. It cannot guarantee completeness. It does not navigate to other pages or support canvas, frames, virtualized readers or protected images. A site may block image requests. Large chapters can exceed browser memory.

## Permissions and privacy

The toolbar action grants active tab access. Scripting reads the title and candidate image URLs. The side panel previews images directly from their hosts and requests optional host access for downloads. Chrome may retain grants until revoked. Export requests omit credentials. Files are generated in memory without a backend or analytics. ZIP preserves common raster formats. PDF converts non-JPEG images to JPEG.

## Development

Use Node 22.21+ and npm. Run `npm ci`, then `npm run dev` for the website. Run `npm run build` to regenerate the static site in docs and docs/mangoa.zip. Extract the new archive and reload the unpacked extension after changes.

Run `npm test` after building with Chrome installed. Tests use the website demo and a synthetic reader fixture. Test the toolbar, host prompts and real reader compatibility manually in Chrome.

The webpage can be served from main /docs on GitHub Pages. Fonts are bundled with their licenses.
