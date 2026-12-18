# Scam Message Checker

A Next.js (App Router) application that analyzes suspicious SMS messages, emails, and direct messages using Google Gemini AI to assess scam/phishing risk, explain warning signs, and provide actionable safety advice.

## Tech Stack

- **Framework:** Next.js (App Router, JavaScript)
- **Styling & Icons:** Tailwind CSS, `lucide-react`
- **Database:** MongoDB with Mongoose
- **Authentication:** HMAC-SHA256 signed HttpOnly session cookie (`scam_session`) + `bcryptjs`
- **Validation:** Zod
- **AI:** Google Gemini (`@google/generative-ai`)

## Environment Variables

Configure `.env.local` in the project root:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/scamchecker
AUTH_SECRET=your_random_secret_key
AI_API_KEY=your_gemini_api_key
AI_MODEL=gemini-3.5-flash-lite
```

## Getting Started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to use Scam Message Checker.
