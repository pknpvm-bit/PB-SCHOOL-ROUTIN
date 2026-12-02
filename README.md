# PB School Routine (Android App)

Offline-first Android mobile application built with **Capacitor + React + TypeScript + Tailwind CSS + local SQLite/IndexedDB**.

## Core Features
- **Offline-First Local SQLite Storage**: All school profile, teacher, subject, class/section, routine, daily absence, and proxy data stay stored locally on your Android device.
- **First-Login School Profile Setup Wizard**: Smart defaults for School Name, HT/TIC Name, Total Classes, Sections per Class, Total Teachers, Day-wise Periods, Period Duration & Timings, Tiffin Time, and single Teachers' WhatsApp Group.
- **School Dashboard & Daily Absent Proxy System**: Live clock, colourful teacher attendance list, RED unassigned / GREEN assigned absent period boxes, ranked substitute selection (including HT & TIC) by fewest classes today, off-slots, and subject/stream match, plus privacy-gated single Teachers' WhatsApp Group sharing.
- **9-Item Side Menu**:
  1. Dashboard
  2. Teacher Information (colourful directory, HT/TIC regular class opt-in, Part-Timer schedule rules, 5 appointment options, WB & Indian subjects + custom)
  3. Class & Section
  4. Subject Information
  5. Auto Routine Maker (9 scheduling rules + Class V–X Sports/Computer/Drawing toggles)
  6. Manual Routine (ready-made grid with real-time RED rule violation explanations)
  7. Print & Save (Class-wise, Teacher-wise, and Consolidated Master Routine PDF/Print + Teachers' WhatsApp Group share)
  8. School Profile Update
  9. Log Out (preserves local SQLite data)

## Build Android APK Automatically via GitHub Actions
1. Push this project to a GitHub repository (`main` or `master` branch).
2. Open the **Actions** tab in your GitHub repository.
3. Click the **Build Android APK (PB School Routine)** workflow run.
4. Once complete, download **pb-school-routine-debug-apk** from the **Artifacts** section and install `app-debug.apk` on your Android phone/tablet.

## Build Locally in Android Studio
```bash
npm install
npm run build
npm install --no-save @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
npx cap open android
```
