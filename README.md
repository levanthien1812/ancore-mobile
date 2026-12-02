# Ancore mobile

Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_ORIGIN` to the Ancore backend origin. Use HTTPS for deployed builds. A physical device needs an address reachable on its network. The Next.js backend needs the mobile authentication migration before serving sign-in.

```sh
npm install
npm start
```

Run `npm run lint` and `npm run typecheck` from this directory. Route files live in `src/app/`, feature code in `src/features/`, and shared UI and infrastructure in `src/shared/`.
