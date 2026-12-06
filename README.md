# Care Saathi — Your Trusted Personal Care Companion

Care Saathi is a full-stack, production-minded **non-clinical personal hygiene assistance platform** designed for elderly individuals (60+), adults with serious functional limitations (40–59), and their families across India.

> **Important Service Boundary:** Care Saathi is **not** a hospital, nursing agency, medical diagnosis tool, or ambulance service. Caregivers provide respectful, consent-first personal hygiene assistance (bathing, bathroom support, grooming, cleanliness).

---

## Implemented Architecture (Parts 1, 2 & 3)

### 1. Web Platform (Next.js 15 App Router + TypeScript + Tailwind CSS)
- **Public & SEO**: Bilingual (English/Hindi) homepage, High-Contrast & Large-Text accessibility modes, Care Tips (`/tips`), dynamic `sitemap.xml`, `robots.txt`, and city landing pages (`/cities/[slug]`) that only mark active operational cities as bookable.
- **12-Step Booking & Smart Matching (`/book`)**: Care recipient selection, configurable eligibility rules, multi-service & add-on selection, dynamic city pricing & coupon validation, configurable tax/GST (disabled at 0% pending CA review), PIN-code coverage check, smart matching of **verified & trained** caregivers, recurring schedules, and **UPI + Cash on Delivery (COD)** payments.
- **Customer Dashboard (`/dashboard`)**: Booking status timeline, invoices, consent-gated care reports, verified 5-star reviews (1 per completed booking), in-app notifications, referral code, and support tickets.
- **Family Dashboard (`/family`)**: Parent profile management, explicit revocable family authorizations, and consent-based care report viewing.
- **Caregiver Portal (`/caregiver`)**: Recruitment application form (`APPLIED` -> manual review, never auto-verified), mandatory training modules & quizzes, visit check-in/check-out with consent verification, structured non-clinical care reports, and earnings/payout tracking.
- **Admin, Operations & Founder Dashboard (`/admin`)**: Financial summary (clearly separating gross booking value, platform commission, caregiver payables, and expenses) with CSV export, manual caregiver payout approvals, recruitment & verification pipeline, CRM lead tracking, coupons, multi-city toggles, and safety incident escalations.
- **AI Care Saathi Assistant & Voice Mode**: Grounded in real Prisma database records (`/api/ai/chat`), strict non-clinical & emergency (`112`/`108`) guardrails, Hindi/English Web Speech API voice input/TTS, and separate AI Companion Mode.

### 2. Native iOS Companion App (`ios-app/CareSaathi/`)
- SwiftUI app (`CareSaathiApp.swift`, `ApiClient.swift`, `ContentView.swift`) wired to `/api/catalog`, `/api/auth/login` (Bearer JWT), `/api/ai/chat`, `AVSpeechSynthesizer`, and emergency `112`/`108` calling.

---

## Local Setup & Running

```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

### Pilot Demo Accounts (when `NEXT_PUBLIC_DEMO_MODE=true`)
- **Customer**: `9876500001` / `CareSaathi@123`
- **Verified Caregiver**: `9811100001` / `CareSaathi@123`
- **Admin**: `9999900001` / `CareSaathi@123`

---

## Pending Third-Party Integrations & Legal Dependencies
1. **Business UPI ID**: Configure the Care Saathi receiving Business UPI ID in the Admin Dashboard (`Payments` tab) before accepting UPI payments. Cash on Delivery (COD) is available out of the box.
2. **WhatsApp / SMS / Email Providers**: Notification dispatcher logs `PROVIDER_NOT_CONFIGURED` until `WHATSAPP_API_URL`, `SMS_PROVIDER_URL`, and `SMTP_*` environment variables are supplied.
3. **CA / GST & Legal Review**: `TaxConfig` defaults to `isTaxEnabled: false` (`0%`). Legal documents (`LegalDocument`) are marked `DRAFT_PENDING_LEGAL_REVIEW` until reviewed by qualified Indian legal and tax professionals.
