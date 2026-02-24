# VitalTrack 🏥

A modern, cross-platform health tracking application built with **React Native (Expo)** and **Firebase**, designed to demonstrate a scalable, serverless architecture for healthcare solutions.

This project serves as a technical showcase for the **Yazen Health** Full-Stack Engineer role, highlighting proficiency in mobile development, cloud infrastructure, and data security.

## 📱 Features

-   **Authentication & Security**:
    -   Secure Email/Password Sign-up & Login using Firebase Auth.
    -   **Row-Level Security (RLS)** via Firestore Security Rules, ensuring strict data privacy (patients can only access their own records).
-   **Health Tracking**:
    -   **Add Entry**: Log daily weight and mood notes.
    -   **Delete Entry**: Long-press any history item to delete incorrect records.
    -   Real-time data synchronization across devices using Firestore listeners (`onSnapshot`).
-   **Data Visualization**:
    -   **Interactive Charts**: Visualizes weight trends over the last 7 days using `react-native-chart-kit` (SVG-based).
    -   **Dashboard**: Displays current weight and calculated **BMI (Body Mass Index)**.
    -   **Smart Indicators**: Color-coded BMI indicators (Underweight/Normal/Overweight/Obese) for instant health status assessment.
-   **Backend Logic**:
    -   **Serverless Cloud Functions** (ready-to-deploy) for automated background processing (e.g., aggregating weight data, sending reminders).

## 🛠 Tech Stack

-   **Frontend**: React Native, Expo (SDK 54), TypeScript
-   **Routing**: Expo Router (v4) - File-based routing
-   **Visualization**: `react-native-chart-kit`, `react-native-svg`
-   **Backend (BaaS)**: Firebase
    -   **Authentication**: User identity management
    -   **Cloud Firestore**: NoSQL real-time database
    -   **Cloud Functions**: Serverless Node.js triggers
-   **State Management**: React Context API + Hooks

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
│   └── types/            # TypeScript interfaces & models
├── functions/            # Firebase Cloud Functions (Backend Logic)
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

-   **Collection `users`**: Stores user profile and aggregate data (Current Weight, BMI).
-   **Sub-collection `weight_logs`**: Stores individual historical entries.

### Security Rules
Strict Firestore rules ensure data isolation:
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
