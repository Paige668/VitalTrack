# VitalTrack

[![CI](https://github.com/Paige668/VitalTrack/actions/workflows/ci.yml/badge.svg)](https://github.com/Paige668/VitalTrack/actions/workflows/ci.yml)

A weight tracking app built with React Native (Expo) and Firebase. Users log their weight, see their current BMI, 7-day average and trend, and can get a daily reminder on days they have not logged yet.

## Features

- Email/password sign-up and sign-in with Firebase Auth. The session survives app restarts.
- Log a weight with an optional note. Input is validated with Zod in the form, by the Firestore security rules, and again in a Cloud Function.
- Dashboard with current weight, BMI, 7-day average, trend and a chart of the last 7 entries. It updates in real time through Firestore `onSnapshot` listeners.
- BMI is calculated from the height entered in Settings. Without a height the dashboard asks for one instead of guessing.
- Long-press an entry to delete it. The stats are recalculated.
- Daily reminder at a time of the user's choice, skipped on days that already have an entry.
- Milestone push notifications: first entry, 7-day streak, BMI reaching the normal range.

## Tech stack

- **App:** React Native 0.81, Expo SDK 54, Expo Router 6, TypeScript, Zod 4, react-native-chart-kit
- **Backend:** Firebase Auth, Cloud Firestore, Cloud Functions (Node.js 22, TypeScript)
- **Testing:** Vitest for unit tests, `@firebase/rules-unit-testing` with the Firestore emulator for security rules
- **CI:** GitHub Actions runs the typecheck, unit tests, functions build and rules tests on every push and pull request

## How it works

### Data model

| Path | Written by | Fields |
|---|---|---|
| `users/{uid}` | App | `heightCm`, `notificationsEnabled`, `reminderHour`, `reminderMinute`, `expoPushToken` |
| `users/{uid}` | Cloud Functions | `currentWeight`, `weightTrend`, `avgWeight7d`, `lastUpdated` |
| `users/{uid}/weight_logs/{logId}` | App | `weight`, `note`, `createdAt` (server timestamp) |

The dashboard reads the aggregates from the user document instead of computing them from the logs.

### Cloud Functions

- `onWeightLogCreated`: validates the new entry with Zod (and deletes it if invalid), recomputes the stats from the latest 7 entries, and sends milestone notifications to users who have them turned on.
- `onWeightLogDeleted`: recomputes the stats, or clears them when no entries are left.

The calculations live in [functions/src/stats.ts](functions/src/stats.ts) without Firebase imports, so they are unit tested directly.

### Validation and security

| Layer | Tool | Checks |
|---|---|---|
| Form | Zod | Weight 20–300 kg, note up to 200 characters, height 100–250 cm. Errors are shown under the field. |
| Database | [Firestore security rules](firestore.rules) | Users can only access their own documents. The app can only write the profile fields listed above, with type and range checks. Entries may only contain `weight`, an optional `note` and a server-set `createdAt`, and cannot be edited. |
| Server | Zod in the Cloud Function | The same schema. Catches documents written outside the app, such as from the console. |

The rules are covered by [tests/firestore.rules.test.ts](tests/firestore.rules.test.ts), which run against the emulator in CI.

## Design decisions and trade-offs

- **Stats are stored, not computed on read.** A Cloud Function writes the current weight, trend and average to the user document so the dashboard reads a single document. The cost is that the numbers update a moment after an entry is saved rather than instantly.
- **Stats are recomputed from the logs on every change.** Firestore triggers can be delivered more than once and out of order, so each run rebuilds the stats from the latest entries instead of adjusting them based on the event. Running it twice gives the same result. It costs one small query per write.
- **BMI is calculated in the app.** It depends on both the latest weight and the height. Computing it on the client means a height change shows up immediately without another trigger. The formula is duplicated in the app and in the functions (for the milestone notification) because the two are built and deployed separately.
- **Entries are immutable.** The app can create and delete entries but not edit them. This keeps the rules and the stats logic simple; a wrong entry is deleted and logged again.
- **Reminders are local notifications.** They fire in the user's time zone and work in Expo Go without a push token. A repeating daily notification cannot skip one day, so the app schedules single reminders for the next 7 days, leaves out today once there is an entry, and refreshes the schedule whenever the dashboard is opened.
- **Notification permission is requested when reminders are turned on**, not at sign-in, so the user knows why the app is asking.
- **Firebase config comes from environment variables.** The web config values are not secret (access is controlled by the security rules), but reading them from `.env` lets the app point at another project or at the local emulators without code changes.

## Known limitations

- The 7-day average and trend use the last 7 entries, not the last 7 calendar days.
- If the app is not opened for a week, the scheduled reminders run out.
- Milestone push notifications need a development build with an EAS project ID and have not yet been tested on a device. Remote push is not available in Expo Go on Android since SDK 53.
- The functions use the v1 API (`firebase-functions/v1`); they have not been migrated to v2.
- There is no password reset, and sign-in errors show Firebase's own messages.

## Getting started

### Prerequisites

- Node.js 22 (the app itself also runs on Node 20)
- Expo Go on your phone, or an iOS simulator / Android emulator
- Java 21, only for the Firebase emulators

### Install

```bash
git clone https://github.com/Paige668/VitalTrack.git
cd VitalTrack
npm install
npm --prefix functions install
```

### Run locally with the emulators

No Firebase project is needed.

1. Create a `.env` file:

   ```bash
   EXPO_PUBLIC_FIREBASE_API_KEY=demo-key
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=demo-vitaltrack
   # localhost for a simulator; your computer's LAN IP for a physical phone
   EXPO_PUBLIC_EMULATOR_HOST=localhost
   ```

2. Start Auth, Firestore and Functions (the Emulator UI is at http://localhost:4000):

   ```bash
   npm run emulators
   ```

3. In another terminal, start the app and scan the QR code with Expo Go:

   ```bash
   npx expo start
   ```

### Run with your own Firebase project

1. In the [Firebase Console](https://console.firebase.google.com/), create a project, enable Email/Password sign-in and create a Firestore database. Cloud Functions requires the Blaze plan.
2. Add a web app and copy its config into `.env`, using `.env.example` as the template.
3. Deploy the rules and functions:

   ```bash
   npx firebase login
   npx firebase use --add
   npx firebase deploy --only firestore:rules,functions
   ```

4. Start the app with `npx expo start`.

### Tests

```bash
npm test                      # app unit tests
npm --prefix functions test   # Cloud Functions unit tests
npm run test:rules            # security rules; starts the Firestore emulator (Java 21)
```

## Project structure

```
VitalTrack/
├── app/                   # Expo Router routes
│   ├── (auth)/            # login
│   └── (app)/             # dashboard, add-weight, settings
├── src/
│   ├── config/            # Firebase setup, env config, emulator switch
│   ├── contexts/          # AuthContext: session state and route guard
│   ├── hooks/             # useReminderSchedule
│   ├── screens/           # Login, Dashboard, AddWeight, Settings
│   ├── types/             # WeightLog, UserProfile
│   └── utils/             # BMI, input parsing, notifications, reminder times
├── functions/src/         # Cloud Functions (index.ts) and stats helpers (stats.ts)
├── tests/                 # Firestore security rules tests
├── firestore.rules
└── firebase.json
```

## Author

Congcong Bi · [github.com/Paige668](https://github.com/Paige668)
