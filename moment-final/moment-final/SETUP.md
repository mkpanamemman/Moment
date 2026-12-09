# Moment: deploy guide (with alerts that work when the app is closed)

## Why your old setup couldn't do this
Alerts that arrive when the app is closed or the screen is off need a small server part
(it remembers your reminder times and pushes them to your phone at the right minute).
**Netlify's drag-and-drop deploy does not upload functions**, so this version has to be
deployed from GitHub or the Netlify CLI. The app itself still works without it
(reminders then only appear while Moment is open).

## Option A: GitHub (works from a phone)
1. Create a free GitHub account and a **new repository** (private is fine).
2. Upload this whole folder's contents (keep the folders: `public`, `netlify`, plus
   `package.json`, `netlify.toml`).
3. In Netlify: **Add new site → Import an existing project → GitHub**, pick the repo.
   Leave the build settings as they are (they're read from `netlify.toml`) and deploy.
4. Open your site, go to **Profile → Enable reminders** and allow notifications.
   You should receive a test alert within a few seconds.

## Option B: Netlify CLI (from a computer)
```
npm install
npm install -g netlify-cli
netlify login
netlify deploy --prod
```
(Choose your existing site when asked, so your address stays the same.)

## iPhone
Apple only allows background alerts for apps added to the Home Screen (iOS 16.4 or newer):
Safari → Share → **Add to Home Screen**, open Moment from the new icon, then
**Profile → Enable reminders**.

## Android / desktop
Works in Chrome/Edge/Firefox, installed or not. If alerts stop on Android, check that
battery saver isn't restricting the browser and that notifications are allowed for the site.

## Good to know
* Everything stays private: your reminders are stored in your own Netlify site (Netlify Blobs).
  Only the reminder time and title are stored, nothing else.
* A scheduled function runs every minute on your site. Netlify's free tier covers this for personal use.
* Reminders are sent for the next 14 days each time you open the app or change a task/habit.
* To check it's running: Netlify dashboard → **Functions → send-reminders → Logs**.
* Optional: set `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` environment variables to use your own keys.
  Otherwise keys are created automatically the first time.
