# Care Saathi — Database & Deployment Guide

## Database Schema (`prisma/schema.prisma`)
- **Local Development / Testing**: SQLite (`DATABASE_URL="file:./dev.db"`).
- **Production**: Change `provider = "postgresql"` in `prisma/schema.prisma` and set `DATABASE_URL` to a managed PostgreSQL connection string (with TLS/SSL enabled). Run `npx prisma migrate deploy`.

## Core Models
- **Identity & Consent**: `User`, `AuditLog`, `CareRecipient`, `FamilyAuthorization`
- **Operations & Coverage**: `City`, `ServiceArea`, `EligibilityRule`, `EligibilityReview`
- **Catalog & Pricing**: `Service`, `AddOn`, `PricingConfig`, `TaxConfig`, `SubscriptionPlan`, `Subscription`
- **Caregivers**: `Caregiver`, `CaregiverApplication`, `CaregiverDocument`, `TrainingModule`, `TrainingCompletion`
- **Bookings & Finance**: `Booking`, `BookingServiceItem`, `BookingAddOnItem`, `BookingTimeline`, `RecurringSchedule`, `CareReport`, `Payment`, `Invoice`, `CaregiverPayout`, `OperationalExpense`
- **Trust & Growth**: `Review`, `CareTip`, `CareTipBookmark`, `Notification`, `Incident`, `SupportTicket`, `Lead`, `Coupon`, `Referral`, `Partnership`, `LegalDocument`

## Production Readiness Checklist
1. Set `NEXT_PUBLIC_DEMO_MODE="false"` and generate a 32+ char `AUTH_SECRET`.
2. Configure automated daily PostgreSQL backups (`pg_dump` / managed snapshots) and point-in-time recovery.
3. Serve strictly over HTTPS behind a reverse proxy / managed platform with security headers (already configured in `next.config.ts`).
4. Configure real `NEXT_PUBLIC_SUPPORT_PHONE` and `NEXT_PUBLIC_SUPPORT_WHATSAPP` before launch.
