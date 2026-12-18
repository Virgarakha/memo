# Memo — Collaborative Visual Workspace (Miro Clone)

Aplikasi kolaborasi visual *infinite canvas* berbasis **Next.js 16 (App Router + TypeScript + Tailwind CSS)** dan **Supabase (PostgreSQL 17, Auth SSR, Row-Level Security, & Realtime Broadcast/Presence)** yang mengimplementasikan alur sistem lengkap dari Miro.

## Fitur Sistem Utama

1. **Autentikasi SSR & Auto-Onboarding (`/login`, `/auth/callback`)**
   - Mendukung Email + Password serta *Passwordless Magic Link*.
   - *Database trigger* otomatis membuat `profile`, `Free Team`, `Space` pertama, dan `My First Board` berisi elemen interaktif awal saat pengguna pertama kali mendaftar.
2. **Workspace Dashboard (`/dashboard`)**
   - Hirarki **Team Switcher** → **Spaces** → **Boards**, tampilan *Home*, *Starred*, *Shared with Me (Guest)*, dan *Trash* (*soft delete*, *restore*, & *permanent delete*).
   - **Command Palette (`Ctrl+K` / `Cmd+K`)** untuk pencarian dan pembuatan board instan dari template.
   - **Simulasi Kuota Free Plan (3 Active Editable Boards)**: Board ke-4 otomatis mengubah board tertua menjadi `View-Only` hingga paket di-*upgrade* atau jumlah board dikurangi (ditegakkan langsung di level PostgreSQL RLS).
   - **Duplikasi Board** lengkap dengan *remapping* relasi `Frame` dan `Smart Connector`.
3. **Infinite Canvas Runtime (`/board/[id]` & `/board/new`)**
   - **Navigasi & Viewport Culling**: Pan, Zoom ke posisi kursor (`Ctrl + Scroll`), Minimap interaktif, *Fit to Screen*, serta *deep-link* `?moveToWidget=<id>`.
   - **Creation Tools**:
     - `V` Select & Lasso Multi-Select
     - `H` Hand / Pan (atau tahan `Space`)
     - `N` Sticky Notes (warna + **👍 Live Voting**)
     - `S` Shapes (Rounded, Rectangle, Circle, Diamond, Pill)
     - `T` Resizable Text
     - `C` Smart Connectors (Curved, Elbow 90°, Straight — otomatis mengikuti pergerakan objek yang terhubung)
     - `F` Frames (*auto-parenting* saat objek diletakkan di dalam Frame + **Presentation Slide Mode**)
     - `P` Freehand Pen
     - `M` Coordinate-Pinned Comment Threads (Reply & Resolve)
   - **Undo / Redo Lokal** (`Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`) dan Duplikasi (`Ctrl+D`).
4. **Kolaborasi Real-Time & Fasilitasi Workshop**
   - **Live Multiplayer Cursors & Active Selection Outlines** menggunakan Supabase Realtime Presence & Broadcast.
   - **Bring Everyone to Me** & klik avatar rekan untuk **Follow Viewport**.
   - **Private Brainstorming Mode** (menyamarkan isi sticky note peserta lain selama sesi aktif) & **Synced Workshop Timer**.
5. **Sharing, RBAC & Live Embed**
   - **Visitors (Public Link)**: Tanpa login (`No access` / `Can view` / `Can comment` / `Can edit`), otomatis mendapat identitas *Visiting Animal* dan dibatasi tidak dapat membuka kunci (*unlock*) objek yang dikunci.
   - **Guests & Team Members**: Undang email spesifik sebagai `Editor`, `Commenter`, atau `Viewer`.
   - **Ask for Access & Request Editor Rights**: Alur permintaan akses ke pemilik board dengan *1-click approval*.
   - **Live Embed**: Parameter `?embedMode=view_only_without_ui` untuk sematan `<iframe>` bersih, serta ekspor **PNG (2x HD)**, **Vector SVG**, dan **JSON Backup (`.memo.json`)**.

## Menjalankan Proyek Secara Lokal

```bash
npm run dev
```

Buka `http://localhost:3000`. Variabel lingkungan Supabase telah dikonfigurasi di `.env.local` (lihat contoh di `.env.example`), dan skema SQL tersedia di `supabase/migrations/20261217080000_init_memo_schema.sql`.
