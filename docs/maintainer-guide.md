# Maintainer guide: preview, edit, and verify

This guide covers day-to-day use of the repository. The site is static: `index.html` loads `assets/js/app.js`, which fetches `data/site-data.json`. There is no package manifest or build step.

## Preview locally

From the repository root, run:

```sh
python -m http.server 8000
```

Open `http://localhost:8000/` for the public site, `http://localhost:8000/admin.html` for the JSON editor, or `http://localhost:8000/setup.html` for the config generator. Use an HTTP server because the pages fetch JSON files; opening them with `file://` can fail.

**Before trying interactive features:** the checked-in `assets/js/config.js` has Firebase enabled and points at the team's existing project and room. A local preview can write to that shared room. To work without shared writes in a separate copy, set `firebase.enabled` to `false` in that copy's `assets/js/config.js` before opening the site. Keep that temporary config change out of a documentation or content commit.

## Where changes are stored

| Feature | Source of truth | How an edit reaches other people |
| --- | --- | --- |
| Site settings, Japanese Plan / Docs pages, and decisions | `data/site-data.json` | Commit the edited JSON and publish the site |
| English Plan / Docs pages and decisions | `EN_CONTENT` in `assets/js/app.js` | The Admin editor does not update these translations |
| Ideas, mindmaps, timeline, and Zoom poll in shared mode | Firestore collections under the configured `rooms/{roomId}` | Saved through the public page when Firebase connects |
| Ideas, mindmaps, timeline, and Zoom poll in local demo mode | Browser `localStorage` | Only visible in that browser |
| Content Types proposals, votes, and comments | Firestore collections under `rooms/{roomId}` | Require a working Firebase connection and anonymous sign-in |
| Content Types starter cards | `data/content-types-seed.json` | The page shows them as previews and seeds missing cards into Firestore |

The language toggle uses built-in English copies for the documents and decisions. Check both languages after editing JSON; a JSON change alone does not update the English copy.

## Publish a document or decision edit

1. Open `admin.html` from a local HTTP server or the deployed site. Its **Settings**, **Documents**, **Decisions**, and **Raw JSON** panels edit an in-memory copy of `data/site-data.json`.
2. Make the changes and select **Download JSON**. Replace the repository's `data/site-data.json` with the downloaded `site-data.json`.
3. Alternatively, in a browser that supports the File System Access API, select **Open JSON**, choose the local repository's `data/site-data.json`, edit it, and select **Save file**.
4. Review the JSON diff, load the public page locally, and check the edited page or decision. Then commit and publish the changed JSON.

Editing in Admin alone does not change the deployed site. The browser-side Admin PIN, if configured, is only a convenience lock and does not grant repository or Firebase access.

## Check collaborative features

1. Confirm whether the public page reports shared or local mode. If shared mode fails, check browser errors, anonymous sign-in, the configured Firebase project and room, and the published Firestore rules.
2. In shared mode, verify an Idea, mindmap change, timeline item, or Zoom response from a second browser session. In local mode, expect edits to stay in the current browser.
3. For **Plan / Docs → Content Types / 投稿コンテンツ案**, use the [Content Types Firebase guide](content-types-setup.md). The 12 seed cards can appear as read-only previews while Firestore initializes. Voting, commenting, and proposing require Firebase. A nickname is a display name; ownership follows the browser's anonymous Firebase UID.
4. If you change `firestore.rules`, publish the rules separately in Firebase. Pushing the file to GitHub does not deploy the rules.

For a new Firebase deployment, use `setup.html` to generate `assets/js/config.js`, enable anonymous Authentication, create Firestore, and publish the included rules. The room ID separates data within a project; it is not an access-control secret.
