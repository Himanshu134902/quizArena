# QuizArena

A real-time multiplayer quiz platform built for live college events, classrooms, and technical competitions. Designed to handle hundreds of concurrent players on free-tier infrastructure with strict host access control, dynamic scoring, and post-event analytics.

**Live Demo:** [quiz-arena-eta-inky.vercel.app](https://quiz-arena-eta-inky.vercel.app/)

---

## Key Features

- **Host Authentication & Dashboard:** Google Sign-In gating for quiz creators with a dedicated dashboard to manage, launch, and lock quiz rooms.
- **Database-Level Security Rules:** Custom Cloud Firestore rules enforcing host-only quiz mutations, room-lock validation, and isolated participant writes.
- **Real-Time Game Loop:** Live synchronization of lobby joins (via PIN or QR code), active questions, countdown timers, response distributions (`LiveBarChart` & `LiveWordCloud`), and an animated final `Podium`.
- **Dynamic Scoring Engine:** Time-decay point calculation paired with consecutive-answer streak multipliers.
- **Lightweight Anti-Cheat:** Tracks browser tab switches and focus loss during active questions to flag suspicious activity in the host report.
- **Rich Question Media & Bulk Import:** Supports code-block syntax highlighting in questions and fast quiz creation via a JSON/text bulk importer.
- **One-Click CSV Analytics Export:** Generates downloadable post-quiz reports with participant scores, accuracy, and tab-switch logs for organizers.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, Vite, Tailwind CSS |
| **Backend / BaaS** | Firebase Authentication (Google OAuth), Cloud Firestore |
| **Load Testing** | k6 (`loadtest.js`) |
| **Deployment** | Vercel (SPA routing via `vercel.json`) |

---

## Architecture & Engineering Highlights

- **Real-Time Sync Without Over-Fetching:** Structured Firestore subcollections (`quizzes/{quizId}/participants` and responses) to separate host broadcast state from player submissions and minimize read amplification on free-tier quotas.
- **Access Control at the Data Layer:** Instead of relying solely on frontend route guards, Firestore Security Rules verify `request.auth.uid == resource.data.hostId` before allowing question transitions, room locking, or score resets.
- **Production Traffic Readiness:** Built and tested for 500+ concurrent student participants during a live campus event, with a `loadtest.js` script included to benchmark concurrency and timeout behavior.

---

## Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/Himanshu134902/quizArena.git](https://github.com/Himanshu134902/quizArena.git)
cd quizArena
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Create a `.env` file in the project root with your Firebase project credentials:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_storage_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 4. Start the development server
```bash
npm run dev
```

### 5. Production build
```bash
npm run build
```

---

## Project Structure

```text
src/
├── components/
│   ├── BulkImporter.jsx       # Batch question import tool
│   ├── LiveBarChart.jsx       # Real-time option distribution chart
│   ├── LiveWordCloud.jsx      # Live open-ended response visualization
│   ├── Navbar.jsx             # Navigation & auth state
│   ├── Podium.jsx             # End-of-quiz animated leaderboard
│   └── QuestionMedia.jsx      # Code snippet & media renderer
├── pages/
│   ├── Home.jsx               # Landing & PIN join screen
│   ├── HostDashboard.jsx      # Authenticated host quiz manager
│   ├── CreateQuiz.jsx         # Quiz builder
│   ├── HostRoom.jsx           # Live host controls & leaderboard
│   └── PlayerRoom.jsx         # Real-time player view & anti-cheat listener
├── utils/
│   └── exportQuizReport.js    # CSV report generator
├── firebase.js                # Firebase SDK initialization
└── App.jsx                    # Route definitions
```

---

## Author

**Himanshu Kumar Choudhary**  
[GitHub](https://github.com/Himanshu134902) · [LinkedIn](https://www.linkedin.com/in/choudharyhimanshuu)