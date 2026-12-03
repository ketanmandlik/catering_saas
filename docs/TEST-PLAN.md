# Caterly — Verification, Quality Assurance & Test Plan

---

## 1. Testing Philosophy & Quality Gates

Caterly adheres to a zero-compromise quality strategy across multi-tenancy security, financial precision, native device reliability, and trilingual localization.

```text
                     ▲
                    / \
                   / E2E \           End-to-End Journeys
                  /-------\          (Inquiry to Settlement)
                 /   INT   \         Integration Tests
                /-----------\        (Cross-Tenant & API RBAC)
               /    UNIT     \       Unit Tests
              /---------------\      (Math, Date, Localization)
```

---

## 2. Unit Testing Specifications

### 2.1 Financial Arithmetic & Quotation Precision
- **File Target:** `packages/contracts/src/quotation-calculator.spec.ts`
- **Invariants:**
  - `(Guest Count × Per-Plate Price) + Sum(AddOns)` must match subtotal to the exact paise.
  - Discount applied before tax calculation.
  - Tax (GST 5%) split exactly: CGST (2.5%) + SGST (2.5%).
  - Fractional paise rounded using standard half-up arithmetic (`ROUND_HALF_UP`).
  - Zero JavaScript floating-point accumulation errors (e.g., `0.1 + 0.2 !== 0.3`).

### 2.2 Date & Time Math (Calendar Month Trial)
- **File Target:** `apps/api/src/modules/subscriptions/trial-calculator.spec.ts`
- **Invariants:**
  - One calendar month addition evaluated in `Asia/Kolkata` (IST) timezone.
  - Month-end date handling:
    - Signup on Jan 31, 2026 → Trial ends Feb 28, 2026 at 23:59:59 IST.
    - Signup on Jan 31, 2028 (Leap Year) → Trial ends Feb 29, 2028 at 23:59:59 IST.
    - Signup on Aug 31 → Trial ends Sep 30 at 23:59:59 IST.
  - Database persistence stores exact equivalent UTC timestamp.

### 2.3 Entitlement Precedence Logic
- **File Target:** `apps/api/src/modules/subscriptions/entitlement.service.spec.ts`
- **Test Matrix:**
  1. `business_status = 'SUSPENDED'` → Always returns `DENIED (TENANT_SUSPENDED)` regardless of subscription or overrides.
  2. `FORCE_DISABLE` override present & not expired → Returns `DENIED (FORCE_DISABLED)`.
  3. `FORCE_ENABLE` override present & not expired → Grants specified plan features.
  4. Active trial within date bounds → Grants Professional features.
  5. Expired trial with no active paid plan → Returns `DENIED (ENTITLEMENT_EXPIRED)` on write operations; allows read operations.
  6. Resource limit exceeded (e.g., active events count >= limit) → Returns `DENIED (LIMIT_EXCEEDED)`.

### 2.4 Phone Number Normalization
- **File Target:** `packages/contracts/src/phone-validator.spec.ts`
- **Invariants:**
  - Strips whitespace, dashes, and parentheses.
  - Converts 10-digit Indian numbers (`9876543210`) to E.164 (`+919876543210`).
  - Correctly handles numbers already prefixed with `+91` or `0`.
  - Rejects invalid phone numbers.

---

## 3. Integration Testing Specifications (NestJS + PostgreSQL)

### 3.1 Strict Cross-Tenant Isolation
- **Test Suite:** `apps/api/test/tenant-isolation.e2e-spec.ts`
- **Scenarios:**
  - Create Tenant A and Tenant B with separate owner users.
  - Tenant A creates customer records, inquiries, and menus.
  - Authenticate as Tenant B:
    - Attempt to `GET /inquiries/:idOfTenantA` → Must return `404 Not Found`.
    - Attempt to `PATCH /customers/:idOfTenantA` → Must return `404 Not Found`.
    - Attempt to query list endpoints (`/customers`, `/menus/items`) → Result must contain zero records belonging to Tenant A.
    - Public endpoint `POST /public/caterers/:slugA/inquiries` creates an inquiry belonging strictly to Tenant A.

### 3.2 Mobile OTP Authentication Lifecycle
- **Test Suite:** `apps/api/test/auth-otp.e2e-spec.ts`
- **Scenarios:**
  - Request OTP → Check challenge created, code hashed in DB (never plaintext).
  - Verify OTP with wrong code → Attempts count increments; returns 400.
  - Exceed max attempts (5) → Challenge invalidated; returns 429.
  - Verify OTP after 5 minutes → Rejects with `AUTH_OTP_EXPIRED`.
  - Rapid consecutive requests (< 60s) → Rejects with resend cooldown error.
  - Successful verification → Returns valid JWT tokens; marks challenge consumed.

### 3.3 Team Onboarding & Multi-Membership Integrity
- **Test Suite:** `apps/api/test/team-invitations.e2e-spec.ts`
- **Scenarios:**
  - Owner of Tenant A invites phone number `P`.
  - User with phone `P` accepts invitation.
  - Verify: User `P` belongs to Tenant A; **no new tenant and no new trial are created**.
  - User `P` switches between multiple businesses; session context updates accurately.

---

## 4. Multilingual & Localization Quality Assurance

### 4.1 String Completeness & Fallback
- Automated script verifies that every translation key in `en.json` exists in `mr.json` and `hi.json`.
- Release build check fails if any key is missing.
- Runtime fallback resolves to English without rendering raw key paths like `home.title`.

### 4.2 Devanagari Glyph & Visual Regression
- Test on real/simulated Android and iOS devices.
- Verify text wrapping on small screens (e.g. iPhone SE / 360dp Android devices).
- Verify line heights prevent clipping of Devanagari vowel diacritics (matras: ि, ी, ु, ू, े, ै, ो, ौ, ं).
- Verify buttons expand dynamically without truncating long Marathi or Hindi words.

### 4.3 In-App Dynamic Language Switching
- User changes language in Settings (`Settings → Language`).
- Verify immediate UI re-render across navigation titles, tab bars, forms, and dialogs without logging out or app restart.
- Verify persisted preference survives app restart.

---

## 5. End-to-End Acceptance Journeys

### Journey 1: Complete Operational Catering Flow
1. Customer visits `caterly.app/c/patil-caterers` and submits inquiry for 250 guests.
2. Caterer receives inquiry in Caterly Mobile App inbox (`NEW_INQUIRY`).
3. Caterer builds quotation v1 (₹450/plate + ₹5,000 transport + 5% GST) and shares branded PDF via WhatsApp.
4. Customer agrees; caterer records ₹25,000 advance payment via UPI.
5. Inquiry transitions to `CONFIRMED`; booking and event records are generated.
6. Caterer assigns event checklist tasks and 4 service staff members.
7. On event day, caterer checks off tasks, marks event completed, and records final balance settlement.

### Journey 2: Trial Expiry & Administrative Override
1. Caterer registers a business and uses the calendar-month Professional trial calculated in Asia/Kolkata.
2. Trial period ends; API blocks new inquiry creation with `ENTITLEMENT_EXPIRED`.
3. Caterer contacts platform support.
4. Super Admin in `Caterly Admin` applies `FORCE_ENABLE` override with reason "Pilot Extension".
5. Caterer app immediately restores full operational access.
6. Audit log verifies action, admin ID, timestamp, and reason.

