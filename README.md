# Simple Finance 💰

A modern, powerful, and intuitive personal finance management application built with Next.js, Firebase, and Gemini AI.

## 🌟 Key Features

### 🤖 Gemini AI Intelligence
*   **Smart Categorization**: Automatically assigns categories to transactions using AI.
*   **Merchant Cleanup**: Cleans messy bank statement descriptions into human-readable merchant names.
*   **Monthly Insights**: Generates personalized spending analysis and financial tips.
*   **CSV Import Assistant**: Helps auto-categorize bulk transaction uploads.

### 📊 Advanced Finance Management
*   **Transfer Matching (G3)**: Automatically detects and links transfers across different accounts (e.g., Checking to Savings).
*   **Net Worth History (G4)**: Visualizes your total wealth over time with interactive area charts and period-over-period growth statistics.
*   **Multi-Account Support**: Track balances across multiple banks and credit cards.
*   **Budgeting**: Set and monitor monthly spending limits for different categories.

### ⚡ Technical Excellence
*   **Real-time Updates**: Powered by Google Firebase for instant data synchronization.
*   **Modern UI/UX**: Built with Tailwind CSS and Radix UI primitives for a premium, accessible experience.
*   **Fully Responsive**: Works seamlessly on desktop, tablet, and mobile.

---

## 🛠️ Tech Stack

- **Framework**: [Next.js 15 (App Router)](https://nextjs.org/)
- **Database**: [Google Firestore](https://firebase.google.com/products/firestore)
- **Auth**: [Firebase Authentication (Google Sign-In)](https://firebase.google.com/products/auth)
- **AI**: [Google Gemini 3.5 Flash](https://aistudio.google.com/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/)
- **Charts**: [Recharts](https://recharts.org/)
- **Icons**: [Lucide React](https://lucide.dev/)

---

## 🚀 Getting Started

### 1. Clone the repository
```bash
git clone <repository-url>
cd simple-finance
```

### 2. Install dependencies
```bash
npm install
```

### 3. Environment Setup
Create a `.env.local` file in the root directory (use `.env.local.example` as a template):

```bash
# Firebase Configuration
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id

# Gemini AI Configuration (server-only, Gemini JS SDK)
GEMINI_API_KEY=your_gemini_api_key
# Optional model override (default is gemini-3.5-flash)
# GEMINI_MODEL=gemini-3.5-flash

# Firebase Admin SDK credentials for authenticated AI routes
FIREBASE_ADMIN_PROJECT_ID=your_project_id
FIREBASE_ADMIN_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your_project_id.iam.gserviceaccount.com
# Keep literal \\n escapes in env files; the app converts them at runtime
FIREBASE_ADMIN_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----\\n"
# Optional alternative: full service-account JSON (raw JSON string or base64 JSON)
# FIREBASE_ADMIN_CREDENTIALS_JSON=

```

### 4. Firebase Console Setup
1.  **Authentication**: Enable **Google Sign-In** in the Firebase Console.
2.  **Firestore**: Create a database in **Native Mode**.
3.  **Indexes**: Create composite indexes for the `transactions` collection:
    *   `accountId` (ASC) + `date` (DESC)
    *   `categoryId` (ASC) + `date` (DESC)

### 5. Run the development server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

---


## Vercel Web Analytics

The root layout includes `Analytics` from `@vercel/analytics/next` to track page
views and client-side navigation, following the [Next.js App Router setup](https://vercel.com/docs/analytics/quickstart).
Enable **Web Analytics** in the demo project's Vercel dashboard, then deploy this
branch with `NEXT_PUBLIC_DEMO_MODE=true`. Visit the deployed demo and check the
Analytics dashboard to confirm events arrive. No analytics API key is required.

## 🧾 Application Logging

Server-side application logs are written to Firestore through the Firebase Admin SDK. Log events are stored in the top-level `eventLogs` collection.

Each log document includes a standard shape with severity, source (`api`, `model`, or `system`), event name, message, optional `userId`, operation, duration, metadata, and serialized error details. AI model calls currently log both success and failure events, while AI API routes log unhandled 500-level failures so production issues can be audited without relying only on console output.

Because logging is fire-and-forget, request handlers do not wait for the Firestore write to complete. If a log write fails, the failure is reported to `console.error` and the original API/model flow continues.

## 📂 Documentation

For deeper dives into specific features, check out:
- [Transfer Matching & Net Worth Implementation](./IMPLEMENTATION_SUMMARY.md)
- [Feature Quick Start Guide](./QUICK_START_GUIDE.md)
- [File Architecture Breakdown](./FEATURE_FILE_STRUCTURE.md)

---

## 🔒 Security
The project is built with security in mind. Ensure your Firestore rules are configured to only allow users to access their own data under the `/users/{userId}` path. AI routes also require an authenticated Firebase session and verify the user's ID token on the server before accessing Gemini or Firestore.

## 📄 License
This project is for educational purposes and internal use.
