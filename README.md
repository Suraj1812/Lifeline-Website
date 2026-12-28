# Lifeline Website

The website of Lifeline Wellness Institute: a preview copy that runs on Vercel, built with React and Vite.

It always runs in test mode. Payments use Stripe test cards, and orders and leads go to the test collections. The backend is not in this repository.

## Run it

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and fill in the settings first.

## Put it on Vercel

1. Import this repository in Vercel. The build settings come from `vercel.json`.
2. Paste the settings under Environment Variables.
3. Deploy.
