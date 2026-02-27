# VitalTrack 🏥

A modern, cross-platform health tracking application built with **React Native (Expo)** and **Firebase**, designed to demonstrate a scalable, serverless architecture for healthcare solutions.

This project demonstrates proficiency in mobile development, cloud infrastructure, and data security, serving as a technical showcase of modern full-stack capabilities.

## 📱 Features

-   **Authentication & Security**:
    -   Secure Email/Password Sign-up & Login using Firebase Auth.
    -   **Per-user Access Control**: Enforced by Firestore Security Rules (users can only read/write their own records).
-   **Health Tracking**:
    -   **Add Entry**: Log daily weight and mood notes with **Zod schema validation** (range checks, length limits) and inline field-level error messages.
    -   **Delete Entry**: Long-press any history item to delete incorrect records.
    -   Real-time data synchronization across devices using Firestore listeners (`onSnapshot`).
-   **Data Visualization**:
    -   **Interactive Charts**: Visualizes weight trends over the last 7 days using `react-native-chart-kit` (SVG-based), with chart data derived via `useMemo` to avoid redundant computation.
    -   **Dashboard**: Displays current weight, calculated **BMI**, **7-day rolling average**, and a **trend indicator** (↑ Rising / ↓ Falling / → Stable).
    -   **Smart Indicators**: Color-coded BMI indicators (Underweight / Normal / Overweight / Obese) for instant health status assessment.
-   **Backend Logic**:
    -   **Cloud Functions (Node.js)**: Firestore-triggered function that validates incoming data with **Zod**, auto-calculates BMI, and runs **7-day trend analysis** (average weight + trend direction) on every new log entry.

## 💡 Engineering Highlights

-   **Real-time Synchronization**: Implemented via Firestore `onSnapshot` for responsive UX with predictable state updates.
-   **NoSQL Modeling**: Optimized for read-heavy mobile flows using denormalized `users/{userId}` + `weight_logs` subcollections. Aggregates (BMI, trend, 7-day avg) are written back to the user document by Cloud Functions for instant client reads.
-   **Schema Validation at Every Layer**: `Zod` enforces data contracts on both the client (form submission) and the server (Cloud Function input), ensuring only valid data ever reaches Firestore.
-   **Render Performance**: `useMemo` memoizes chart data derivation; `useCallback` stabilizes event handlers and `FlatList` render functions to prevent unnecessary re-renders on low-end devices.
-   **Security-First Approach**: Applied least-privilege Firestore rules with authenticated access patterns, backed by server-side Zod validation as a second line of defence.
-   **UX/UI Considerations**: Includes loading/empty/error states and inline validation feedback for a smooth, forgiving user experience.

## 🛠 Tech Stack

-   **Frontend**: React Native, Expo (SDK 54), TypeScript
-   **Routing**: Expo Router (v4) - File-based routing
-   **Validation**: `Zod` — client-side form validation & server-side Cloud Function input validation
-   **Visualization**: `react-native-chart-kit`, `react-native-svg`
-   **Backend (BaaS)**: Firebase
    -   **Authentication**: User identity management
    -   **Cloud Firestore**: NoSQL real-time database
    -   **Cloud Functions**: Serverless Node.js triggers (BMI calculation, trend analysis)
-   **State Management**: React Context API + Hooks (`useMemo`, `useCallback`)

## 📂 Project Structure

```
VitalTrack/
├── app/                  # Expo Router pages (File-based navigation)
│   ├── (auth)/           # Authentication routes (Login)
│   ├── (app)/            # Protected application routes (Dashboard, Add Weight)
│   └── _layout.tsx       # Root layout configuration
├── src/
│   ├── config/           # Firebase initialization & config
│   ├── contexts/         # React Contexts (Global Auth State)
│   ├── screens/          # UI Components & Screens
│   └── types/            # TypeScript interfaces & models (WeightLog, UserProfile, WeightTrend)
├── functions/            # Firebase Cloud Functions (BMI calculation, trend analysis)
└── firestore.rules       # Database Security Rules
```

## 🚀 Getting Started

### Prerequisites
-   Node.js (v18+)
-   Expo Go app on your mobile device (iOS/Android)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/Paige668/VitalTrack.git
    cd VitalTrack
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure Firebase:**
    -   Create a project in the [Firebase Console](https://console.firebase.google.com/).
    -   Enable **Authentication** (Email/Password).
    -   Enable **Firestore Database**.
    -   Create a Web App in Project Settings and copy the config object.
    -   Paste your configuration into `src/config/firebase.ts`.

4.  **Run the application:**
    ```bash
    npx expo start -c
    ```
    -   Scan the QR code with the **Expo Go** app on your phone.

## 🔐 Security & Architecture

### Database Schema (NoSQL)
The database is designed for read-heavy mobile usage using **denormalization**:

-   **Collection `users`**: Stores user profile and computed aggregates (current weight, BMI, 7-day average, weight trend). These fields are kept up-to-date by Cloud Functions on every new log entry, enabling instant dashboard reads without extra queries.
-   **Sub-collection `weight_logs`**: Stores individual historical entries.

### Data Validation Strategy

Validation is enforced at two independent layers:

| Layer | Tool | Scope |
|---|---|---|
| Client (form) | `Zod` | Weight range (20–300 kg), note length (max 200 chars) |
| Server (Cloud Function) | `Zod` | Same schema applied to raw Firestore document data before processing |
| Database | Firestore Security Rules | Authentication & per-user document ownership |

### Security Rules
Strict Firestore rules ensure data isolation (rules also validate document ownership and restrict writes to expected fields):

```javascript
match /users/{userId} {
  allow read, write: if request.auth != null && request.auth.uid == userId;
}
```

## 👤 Author

**Congcong Bi**
-   Portfolio: [github.com/Paige668](https://github.com/Paige668)
-   Role: Full-Stack Engineer / HealthTech Enthusiast

---
*Built with ❤️ for better health.*
