# ImageHub — UI/UX Design Brief

Prepared in accordance with `ui-design-skill-system` (`SKILL.md` and Skills 01–12).

## Product
- **Product name**: ImageHub
- **Product type**: Private, single-administrator Backend-as-a-Service (BaaS) control plane & API gateway
- **Technical stack**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS v4, Lucide icons, Recharts, React Hook Form + Zod

## Users and Goals
- **Primary user**: Solo developer / administrator managing multiple website backends.
- **Secondary users**: None in the dashboard (single-admin private platform; website developers integrate via `@imagehub/sdk` and API keys).
- **Main user problem**: Having to separately configure, monitor, and integrate Neon PostgreSQL and Cloudinary in every new website project.
- **Most important task**: Create a project (provisioning Neon DB + Cloudinary folder), obtain a unified Project ID + API Key, and monitor database & file storage usage separately.
- **Success signal**: Developer connects a website in < 2 minutes using one `IMAGEHUB_PROJECT_ID` and `IMAGEHUB_API_KEY`, with accurate quota enforcement and clear operational visibility.

## Visual Direction — Technical Precision & Quiet Craft
- **Concept**: Clean, high-contrast developer infrastructure interface. Restraint over decoration.
- **Light-first + Dark mode**:
  - Light: warm-neutral canvas (`#f7f8f9`), crisp white surfaces (`#ffffff`), subtle 1px borders (`#e4e7ec`), deep slate ink (`#111827`).
  - Dark: layered slate surfaces (`#0b0e14` canvas, `#111622` surface, `#181f2e` elevated) with subtle luminance borders (`#232c3d`) instead of heavy shadows.
- **Accent**: Deep Emerald-Teal (`#0d9488` light / `#14b8a6` dark) for primary actions, active navigation, and focus highlights.
- **Typography**: `Plus Jakarta Sans` (UI) + `JetBrains Mono` (IDs, key prefixes, byte measurements, timestamps, SDK code). `tabular-nums` for all numeric columns and KPIs.
- **Anti-Generic Commitments**:
  - No purple/blue hero gradients, no glassmorphism blobs, no glowing borders, no pill-shaped everything.
  - Use open tables, dividers, and whitespace rather than wrapping every element in a card.
  - Persistent form labels (never placeholder-only), inline helper text, and explicit destructive confirmations.
  - Status always pairs color with text + icon/label (never color alone).
  - Respect `prefers-reduced-motion: reduce`; 150–250ms ease-out transitions only where clarifying state.

## Information Architecture & Navigation
- **Sidebar (persistent on desktop, slide-over drawer on mobile)**:
  1. Overview (`/dashboard`)
  2. Projects (`/dashboard/projects`)
  3. Database (`/dashboard/database`)
  4. File Storage (`/dashboard/storage`)
  5. API Keys (`/dashboard/api-keys`)
  6. Usage Analytics (`/dashboard/analytics`)
  7. Integrations (`/dashboard/integrations`)
  8. Settings (`/dashboard/settings`)
- **Top Header**: Breadcrumb / current page context, quick "Create Project" CTA (on relevant views), theme toggle (Light/Dark), and admin session menu (Sign out).
- **Primary Flows**:
  - Admin Login (`/login`) -> Overview (`/dashboard`)
  - Create Project Wizard (Step 1: Basic Info -> Step 2: Database Allocation -> Step 3: File Storage Allocation -> Step 4: Review -> Step 5: Provisioning & One-Time API Key Reveal)
  - Project Details (`/dashboard/projects/[id]`) with sub-tabs: Overview, Database, Storage, API Keys, Usage, Settings.

## Responsive & Accessibility Plan
- **Breakpoints**: Mobile (`< 768px`, drawer nav + stacked KPIs/cards), Tablet (`768px–1279px`), Desktop (`>= 1280px`, persistent 240px sidebar + fluid workspace up to `1440px`).
- **Accessibility**: WCAG 2.2 AA contrast (>= 4.5:1 normal text, >= 3:1 large text), visible focus-visible rings, keyboard-navigable menus/modals/tabs, `aria-label` on icon-only controls, `24x24px` minimum (targeting `36-44px`) touch targets.
