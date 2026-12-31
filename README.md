# Listening Record: Spotify Personal Archive

A private, local-first archive for exploring your Spotify data export. Drop in the ZIP or RAR file Spotify sends you, and browse your listening history, top tracks, artists and albums, playlists, library and account data.

**Live:** https://spotify-stats-tracker.vercel.app

Everything runs in your browser. The archive is unpacked and parsed on your device and never uploaded to a server. Uploads you choose to keep are saved in the browser's IndexedDB, so you can reopen them later.

![Listening Record welcome screen with sample data](docs/images/welcome.png)

## Features

**The record**
- **Overview:** headline numbers and charts for your whole export
- **Listening history:** every play, searchable
- **Tracks, Artists, Albums:** rankings by plays and listening time

**Interpretation**
- **Taste over time:** how your top artists and tracks change
- **Listening patterns:** when you listen, by hour and day

**The account**
- **Playlists** and **Your library**
- **Account details** and **Additional data:** the other files in the export, with values that look sensitive (emails, phone numbers, addresses, tokens) masked

**Transparency**
- **Data inspector:** browse the raw files behind every number
- **Methodology:** how each figure is calculated, and what the export does and doesn't contain

You can also export a **recap card**, a shareable image summarising your listening.

## Getting your data

1. Go to [Spotify Privacy settings](https://www.spotify.com/account/privacy/) and request **Account data**. Request **Extended streaming history** too if you want your full lifetime history.
2. Spotify emails you a download link, usually within a few days.
3. Open the app and choose the `.zip` you downloaded.

## Tech stack

React · TypeScript · Vite · Recharts · libarchive.js (ZIP/RAR in the browser) · IndexedDB · Lucide icons · Vercel Analytics

## Run locally

Requires Node.js 20 or newer.

```bash
npm install
npm run dev      # start the dev server
npm run build    # type-check and build for production
npm run lint     # ESLint
```

## Project structure

```
src/
  data/         # archive loader, analytics, privacy masking, IndexedDB storage
  pages/        # Overview, History, Rankings, Patterns, Archive pages
  components/   # layout, charts, tables, welcome screen, recap card
```

`DESIGN_SPEC.md` is the design system used for the interface.

## License

[MIT](LICENSE)
