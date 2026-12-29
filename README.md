# KYUDAI SAI / KOHO — Festival Notebook

A static planning notebook for the Kyudai Festival publicity team. The public site reads documents and decisions from `data/site-data.json`; team ideas, mindmaps, the timeline, Zoom availability, and Content Types use Firebase when connected. The site runs directly from the repository root on GitHub Pages, with no build step.

## What is included

- **PLAN / DOCS** — turn plans and handover information into clean visual pages instead of dumping files into a folder.
- **CONTENT TYPES** — nickname-only proposals, votes and comments in a new Plan subtab, stored in Firestore.
- **IDEA WALL** — fast member submissions with category filtering.
- **MINDMAP** — draggable nodes; add children, edit, delete, and reorganize ideas.
- **DECISIONS** — a short log of what was actually decided.
- **TIMELINE** — a shared, editable publicity schedule with milestone details and status tracking.
- **ZOOM POLL** — September 24–30 availability in 30-minute slots; click or drag to select free times and review responses.
- **ADMIN / EDITOR** — edit site settings, documents, visual blocks, and decisions without manually writing JSON.
- **SETUP HELPER** — generates `assets/js/config.js` for Firebase sharing and an optional admin PIN.
- Responsive **Festival Notebook** visual system for phones and desktop.

## 1. Run or publish this repository

- To preview locally, serve the repository root with `python -m http.server 8000` and open `http://localhost:8000/`. Opening `index.html` through `file://` can block the JSON requests.
- To publish a fork or copy, keep `index.html` at the repository root. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. Open `https://YOUR-NAME.github.io/YOUR-REPO/` after deployment.

The checked-in `assets/js/config.js` currently enables the project's Firebase connection. A local preview of this repository may therefore use shared data. For an independent deployment, configure your own Firebase project and room before publishing; see [the setup helper](setup.html) and [Content Types setup](docs/content-types-setup.md). Setting `firebase.enabled` to `false` uses browser-local demo storage for Ideas, Mindmaps, Timeline, and Zoom; Content Types then remains a read-only preview. No build or package installation is required.

## 2. Admin page

Open:

`https://YOUR-NAME.github.io/YOUR-REPO/admin.html`

The editor can:

- edit site title, tagline, phase, date, accent, repo URL
- add/edit/delete documents
- create visual content blocks
- edit decisions
- edit raw JSON when needed
- download a replacement `site-data.json`

### Easiest content update workflow

1. Open `admin.html`.
2. Edit your content.
3. Click **Download JSON**.
4. In GitHub, replace `data/site-data.json` with the downloaded file and commit.

### Even faster on Chromium browsers

The admin supports the File System Access API:

1. Keep a local clone/copy of this repo.
2. In Admin, click **Open JSON** and choose your local `data/site-data.json`.
3. Edit.
4. Click **Save file**.
5. Git commit/push the changed file.

Safari/Firefox can use the Download JSON workflow instead.

## 3. Shared Ideas + Mindmaps + Timeline + Zoom Poll

For the collaborative **Content Types / 投稿コンテンツ案** subtab, see [the Firebase setup guide](docs/content-types-setup.md). It uses the existing anonymous Firebase authentication and requires the updated Firestore rules. Visitors only enter a nickname; no email, password or account setup is needed. It does not save votes or comments to the JSON editor.

This repository currently has Firebase enabled in `assets/js/config.js`. When the connection succeeds, the Ideas, Mindmap, Timeline, Zoom Poll, and Content Types features use the configured Firestore room. If Firebase is disabled or unavailable, Ideas, Mindmap, Timeline, and Zoom use browser-local demo data. Content Types shows seed previews, but voting, comments, and proposals require Firebase. Firebase's web config is public by design; Firestore rules control access.

### Firebase setup for an independent deployment

1. Create a Firebase project at the Firebase Console.
2. Add a **Web app** to the project.
3. Enable **Authentication → Sign-in method → Anonymous**.
4. Create a **Cloud Firestore** database.
5. Open Firestore **Rules** and paste the contents of the included `firestore.rules`, then publish the rules.
6. Visit your deployed `setup.html` (or open it through a local web server).
7. Check **Enable Firebase**.
8. Use a long random **Room ID**. This separates your team's data from any other room in the same Firebase project.
9. Paste the Firebase web config values.
10. Optionally set an Admin convenience PIN.
11. Click **Download config.js**.
12. Replace `assets/js/config.js` in the GitHub repo with the downloaded file and commit.

After that:

- member ideas are shared
- the mindmap is shared
- timeline additions and edits are shared
- Zoom candidate times and availability responses are shared
- the site still remains a static GitHub Pages site

### Important security note

The supplied Firestore rules are intentionally simple for a student-team workspace:

- access is scoped by the configured room ID and the included Firestore rules
- anonymous Firebase sign-in enables the public collaboration features; a nickname is only a display name
- the room ID and browser-side admin PIN are not security boundaries

Read [`firestore.rules`](firestore.rules) and [the Content Types setup guide](docs/content-types-setup.md) before using the site for sensitive material.

This is suitable for a small internal collaboration site, but it is **not a private or high-security system**. A determined person who finds the site can interact with the public collaboration features. If you later need stronger access control, use Firebase email/Google authentication and UID-based rules.

## 4. Admin PIN

The optional PIN is only a **convenience lock** for `admin.html`. Because GitHub Pages is static, the PIN check runs in the browser and should not be treated as security.

Use `setup.html` to generate a hashed PIN automatically.

Also note: the Admin editor does not directly publish to GitHub, so someone opening the page cannot change the deployed documents unless they also have write access to the repository.

## 5. Writing documents visually

Documents are stored in `data/site-data.json` as blocks. The admin page supports:

- **Text** — normal section
- **Callout** — taped/highlighted important statement
- **Checklist** — open questions / task list
- **Timeline** — dates and phases
- **Cards** — small grouped ideas
- **Split** — two-column comparison
- **Links** — resource list
- **Quote** — emphasized quote/note

This lets you turn a long handover or planning document into a more readable page.

## 6. Adding PDFs or other files

Put files in the `docs/` folder, for example:

`docs/koho-handover.pdf`

Then add a **Links** block in Admin and use:

`./docs/koho-handover.pdf`

You can keep the visual summary in PLAN while still linking to the original file.

## 7. Main files

```text
index.html                 public site
admin.html                 content editor
setup.html                 config generator
assets/css/style.css       Festival Notebook theme
assets/js/app.js           public site behavior
assets/js/admin.js         editor behavior
assets/js/cloud.js         Firebase sync adapter
assets/js/content-types.js Content Types UI and shared actions
assets/js/config.js        collaboration/admin configuration
data/site-data.json        main editable documents and decisions
data/content-types-seed.json 12 starter Content Types cards
firestore.rules            recommended Firestore rules
docs/                      optional PDFs/resources
```

## Maintainer workflow

For local preview, content ownership, publishing Admin edits, and checking shared features, see the [maintainer guide](docs/maintainer-guide.md).

## Notes

- Do not open `index.html` directly with `file://`; browsers may block JSON loading. Use GitHub Pages or a local HTTP server.
- The project intentionally uses no build system and no framework so it stays easy to maintain after handover.
