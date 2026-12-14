> ### ⚠️ Disclaimer
>
> This project is in **beta** and was **built with the assistance of AI**.
>
> The code has not been reviewed by a professional security auditor, and no
> formal security testing has been carried out. It is provided as-is, for
> educational and personal use.
>
> You are responsible for your own data. Review the
> [Firestore rules](firestore.rules) before trusting it with anything
> sensitive, and do not use it to store confidential or regulated information.
> The authors accept no liability for data loss, security incidents, or any
> other damage arising from use of this software.

# FountHW — Homework Manager

A small, focused homework manager for classrooms. Teachers create a class and
share a 6-digit PIN. Students join with the PIN, see only the homework meant for
their group, mark it done, and get grades back. Parents can follow their own
child's homework and marks with a private parent PIN.

The app runs as a responsive web app and is also packaged for **Windows
(Electron)** and **Android (Capacitor)**.

## Features

- Email/password authentication with password reset by email
- Email domain validation on signup (the domain must be able to receive mail)
- Teacher creates a class, renames it, rotates its PIN, and copies an invite
- Students join with the class PIN
- Homework with due dates, optional grading, maximum points, and group targets
- Teachers can edit or delete homework and announcements
- Split a class into named groups and target work at one or several groups
- Students mark homework as done and undo an ungraded submission
- Student filters: To do / Done / All, with overdue badges and a real next-due date
- Teachers grade submissions and see class averages
- Teacher **Students** tab: search, group, submissions, grades, averages, last activity
- Class announcements
- Parent accounts: link children with their parent PIN and switch between them
- Profile page: change username or password, view the current class PIN
- Admin panel: review accounts, ban/unban, search cleared and banned accounts,
  broadcast system notifications, maintenance mode, and data repair
- Real-time updates via Firebase, with an offline banner and cached profile fallback
- Light and dark themes using the "Ink & Paper" design system

## Tech stack

- React 18 + Vite 5
- Firebase Auth + Firestore (persistent local cache)
- DNS-over-HTTPS MX lookup for signup email validation
- Electron 45 + electron-builder for Windows
- Capacitor 8 for Android
- GitHub Pages deployment for the web build

## Getting started

```bash
npm install
npm run dev
```

Create `.env` from your Firebase project values (see `src/firebase.js`):

```env
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_ADMIN_EMAIL=you@example.com
```

`VITE_ADMIN_EMAIL` is the one account that gets the Admin tab. It must be a
teacher account.

### Class flow

1. Register as a **Teacher** — the app creates a class and a 6-digit PIN.
2. Share the PIN (or the copied invite) with students.
3. Students register as **Student** with the class PIN.
4. Students open **Profile → Parent PIN** and give that PIN to a parent.
5. A parent registers as **Parent**, then links the child with the parent PIN
   and the child's username.

Parents can link more than one child and switch between them. A parent cannot
currently unlink a child, and an account belongs to one class; both are
limitations of the frozen Firestore rules for this release.

## Password reset

The sign-in screen has **Forgot password?**. It sends a Firebase password reset
email to the address on the account. If no account exists, the screen still
shows the same message so it cannot be used to discover registered emails.

A teacher or admin can also reset a password from the Firebase console
(Authentication → Users → "Set a new password").

## Groups and targeting

A class can be split into named groups.

1. Teacher opens **Groups** and creates groups ("Group A", "Group B"…).
2. Teacher moves students with the dropdown on each row.
3. When creating homework or an announcement, the teacher picks
   **Everyone in the class**, one group, or several groups.
4. Students see only items that target their group, or everyone.

> **"Everyone in the class" is different from "all groups".**
> *Everyone* stores the wildcard `*`, so students who are not in any group see
> the item too. Ticking every group by hand stores those group ids and
> deliberately leaves ungrouped students out. The picker explains this.

Group isolation is enforced **in Firestore rules**, not just hidden in the UI.
A student who crafts a query for another group is rejected by the server.
Grades cannot be self-awarded either: a submission is created with status
`done` and no grade, and only the class teacher (or admin) can add a grade.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Build the web app for GitHub Pages (`/FountHW/` base) |
| `npm run preview` | Preview the production web build |
| `npm run test:app` | Run the app-state unit tests (no Firebase needed) |
| `npm run test:rules` | Run the Firestore rules tests (needs Firebase CLI + emulators) |
| `npm run emulators` | Start Auth + Firestore emulators for rules tests |
| `npm run build:desktop` | Build with relative asset paths for Electron |
| `npm run electron` | Run Electron against the built `dist/` folder |
| `npm run dist:win` | Build the Windows installer with electron-builder |
| `npm run cap:sync` | Build for mobile and sync assets into `android/` |
| `npm run cap:android` | Sync, then open the Android project in Android Studio |
| `npm run cap:add:android` | Recreate the Android platform if it is missing |

## Desktop (Windows)

The desktop build uses `electron/main.cjs`. It serves the built app from a
loopback-only HTTP server instead of `file://`, so Firebase Auth, IndexedDB and
the persistent Firestore cache behave exactly as they do in a browser. The
renderer has context isolation and sandboxing enabled, Node integration is off,
and external links open in the default browser.

```bash
npm run build:desktop
npm run electron        # runs against dist/
npm run dist:win        # produces release/FountHW Setup ... .exe
```

The Windows installer uses `build/icon.ico` and is written to `release/`.
Running `dist:win` from Linux may need Wine; build on Windows for a clean
installer.

## Android

`capacitor.config.json` points at `dist/`. The generated `android/` project uses
the app id `com.founthw.app` and package name `FountHW`.

```bash
npm run cap:sync
npm run cap:android     # opens Android Studio
```

Then build/run from Android Studio, or use Gradle directly when a JDK and the
Android SDK are installed:

```bash
cd android && ./gradlew assembleDebug
```

The web layout already respects safe-area insets for notches and gesture bars.
Brand icons, adaptive icons, and splash screens are generated from one source by
`python3 scripts/generate-icons.py`.

## Security trade-offs (deliberate)

- **Class PINs are readable by any signed-in user.** Joining matches students to
  classes by querying `classes` for the PIN, so that collection must be
  readable. A determined user could discover another class's PIN by guessing.
  Invite links or hashed PINs would remove this, but that needs backend changes.
- **PIN uniqueness is enforced best-effort in the UI.** Firestore rules cannot
  enforce uniqueness across documents, so the app checks for a free PIN before
  and after writing it. Two teachers claiming the same PIN in the same instant
  remains a theoretical race.
- **Teacher accounts are self-declared.** Anyone can register as a teacher; the
  admin Review queue flags teacher accounts so the admin can confirm or ban them.
- **Parents are trusted after linking.** A parent PIN plus the child's username
  links the account. Parents can read that child's homework, submissions and
  grades, but cannot write submissions.

> **Why students use two queries:** Firestore rules are not filters. If a query
> would return a document the user may not read, the whole query fails. Students
> therefore fetch "targeted at everyone" and "targeted at my group" with two
> `array-contains` queries instead of one `classId` query. That needs the
> composite indexes in `firestore.indexes.json`.

## Known limitations

- Parents cannot unlink a child from the UI.
- A user belongs to exactly one class; moving classes is not supported.
- Homework and announcements use a single "done" submission per student in the
  UI. The rules do not enforce uniqueness server-side, so a hand-crafted API
  call could create duplicates.
- Android and Windows packages must be produced on a machine with the relevant
  toolchain (Android SDK/JDK, or Windows for the cleanest NSIS installer).

---

> **Disclaimer:** This application was generated with the assistance of AI.
> While efforts have been made to ensure functionality and security, the code
> has not undergone professional security auditing. Use at your own discretion.
> The developers are not liable for any data loss, security issues, or other
> problems that may arise from using this application.
