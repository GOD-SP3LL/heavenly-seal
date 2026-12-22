# Heavenly Seal

An offline Windows desktop file-locking vault built with **Tauri v2**, **Rust**, **React**, and **TypeScript**.

## Why I made it

Honestly? **I was bored.** It's simply for my personal use.

And yes—I already know there is zero UI uniformity. I basically stitched together a bunch of UI ideas from different apps, screenshots I found on the internet, and designs generated with Claude, and just kept tweaking things until it felt fun to use.

## What it does

- **100% offline & local-first** (`connect-src 'none'`, zero cloud telemetry, zero `%TEMP%` plaintext files)
- **AES-256-GCM + Argon2id + Windows DPAPI** hardware-bound encryption
- **Decoy vault & panic wipe** — separate decoy password, and **4 consecutive wrong passwords** permanently overwrite & shred all real vault files (including anything in Trash) across 4 passes
- **Deceptive HTTP error disguise screens** with a floating `Status | Support` popover (RFC-accurate status copy, 3-step animated check pipeline with dotted connectors)
- **In-memory multi-file preview player** — notes, code, images, videos, audio, and PDFs in a single RAM-only playlist queue with hover animations
- **Encrypted `Trash` folder** — soft-delete with `Restore` or permanent 4-pass `Shred`
- **Marquee drag-select** (mouse drag & touchpad double-tap-and-drag)
- **Borderless fullscreen** with a browser-style auto-hiding top window bar

## Running / Building

```bash
npm install
npm run tauri dev
```

To build the release binary:

```bash
npx tauri build --no-bundle
```

The NSIS setup installer script lives at `src-tauri/installer.nsi`.

---

Built by [@GOD-SP3LL](https://github.com/GOD-SP3LL)
