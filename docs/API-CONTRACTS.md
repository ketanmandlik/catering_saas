# Caterly — API Contracts & Interface Blueprint

## Pilot implementation notes

- The API uses `/api/v1`. A development OpenAPI document is served at `/api/docs`.
- `POST /auth/tenant` checks an active membership and returns a new scoped access token. The session’s previous tenant token is rejected after selection.
- Business registration, inquiry creation, conversion, public inquiry submission, and payment creation require an `Idempotency-Key` UUID. The registration response includes the new access token and Professional trial. Invitation acceptance also returns the newly scoped access token.
- The operational API expresses amounts as integer paise. Quote snapshots and payment entries are immutable. To correct a payment, post an adjustment or refund. Completing an event preserves its ledger and outstanding balance.
- `GET /business/qr` returns the published booking URL and a PNG data URL. `GET /quotations/:id/pdf?format=base64` returns an authenticated PDF data URL for native sharing. The PDF endpoint without this option returns a PDF binary.
- `GET /admin/tenants/:tenantId/subscription-audit` returns the actor, reason, and before/after states. Platform admin authentication is separate from phone OTP authentication.

**Specification Standard:** RESTful JSON over HTTPS  
**Validation Standard:** Shared Zod schemas (`packages/contracts`)  
**Authentication Standard:** HTTP Authorization Header `Bearer <JWT>`  
**Locale Negotiation:** `Accept-Language` header (`en`, `mr`, `hi`)

---

## 1. Global Request & Response Conventions

### 1.1 Success Response Envelope
All successful 2xx responses return a consistent envelope:
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 45,
    "totalPages": 3
  }
}
```

### 1.2 Error Response Envelope
All 4xx and 5xx responses return structured, machine-readable error codes:
```json
{
  "success": false,
  "error": {
    "code": "AUTH_OTP_EXPIRED",
    "message": "The verification code has expired. Please request a new code.",
    "details": [
      {
        "field": "otp",
        "code": "INVALID_FORMAT",
        "message": "OTP must be 6 digits"
      }
    ]
  }
}
```

### 1.3 Tenant Context Propagation
Authenticated requests require a valid Bearer JWT. The NestJS backend extracts:
- `req.user.userId`: Verified user ID
- `req.user.tenantId`: Active tenant context derived from the active membership
- `req.user.role`: Role in the active tenant (`OWNER`, `ADMIN`, `MANAGER`, `STAFF`)

Client applications **never** pass raw `tenant_id` in request query strings or mutation bodies for tenant-scoped operations; the active tenant context is strictly extracted from the cryptographic token.

---

## 2. Authentication & Identity Endpoints

### `POST /auth/otp/request`
Initiates mobile phone verification challenge. Rate-limited to 3 requests per 5 minutes per IP/phone.
- **Auth:** Public
- **Request Body:**
```json
{
  "phone": "+919876543210"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "challengeId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "resendAvailableInSeconds": 60,
    "expiresInSeconds": 300
  }
}
```

### `POST /auth/otp/verify`
Verifies OTP code and returns authentication tokens.
- **Auth:** Public
- **Request Body:**
```json
{
  "challengeId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  "otp": "492018"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "d8e3b1c2...",
    "user": {
      "id": "a1b2c3d4-...",
      "fullName": "Suresh Patil",
      "phone": "+919876543210",
      "preferredLanguage": "mr"
    },
    "memberships": [
      {
        "tenantId": "e5f6a7b8-...",
        "tenantName": "Patil Caterers Pune",
        "role": "OWNER",
        "businessStatus": "ACTIVE"
      }
    ],
    "requiresOnboarding": false
  }
}
```

### `POST /auth/refresh`
Rotates refresh token and issues a new access token.
- **Auth:** Public (requires valid refresh token)
- **Request Body:**
```json
{
  "refreshToken": "d8e3b1c2..."
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOi...",
    "refreshToken": "f9a4c5e6..."
  }
}
```

### `POST /auth/logout`
Revokes the refresh token and terminates the device session.
- **Auth:** Authenticated
- **Response (200 OK):**
```json
{
  "success": true,
  "data": { "message": "Successfully logged out" }
}
```

### `GET /me`
Retrieves authenticated user profile and membership state.
- **Auth:** Authenticated
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "a1b2c3d4-...",
      "fullName": "Suresh Patil",
      "phone": "+919876543210",
      "preferredLanguage": "mr"
    },
    "activeTenant": {
      "id": "e5f6a7b8-...",
      "name": "Patil Caterers Pune",
      "role": "OWNER"
    }
  }
}
```

### `PATCH /me/preferences`
Updates user-specific preferences (such as app language).
- **Auth:** Authenticated
- **Request Body:**
```json
{
  "preferredLanguage": "mr"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "preferredLanguage": "mr"
  }
}
```

---

## 3. Tenant Registration & Team Management

### `POST /tenants/register`
Onboards a new catering business, creates OWNER membership, and provisions a 1-month Professional trial.
- **Auth:** Authenticated
- **Request Body:**
```json
{
  "businessName": "Shree Ganesh Catering",
  "ownerFullName": "Ganesh Shinde",
  "city": "Pune",
  "state": "Maharashtra",
  "contactPhone": "+919876543210"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "tenant": {
      "id": "9c8b7a6f-...",
      "name": "Shree Ganesh Catering",
      "slug": "shree-ganesh-catering-pune",
      "businessStatus": "ACTIVE"
    },
    "subscription": {
      "plan": "PROFESSIONAL",
      "status": "TRIAL",
      "trialEndsAt": "2026-12-01T23:59:59Z"
    }
  }
}
```

### `POST /tenants/:tenantId/invitations`
Invites a team member by phone number with a specific role.
- **Auth:** Authenticated (Role: `OWNER`, `ADMIN`)
- **Request Body:**
```json
{
  "phone": "+919811223344",
  "role": "MANAGER"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "invitationId": "4c3b2a1f-...",
    "phone": "+919811223344",
    "role": "MANAGER",
    "expiresAt": "2026-11-08T12:00:00Z"
  }
}
```

### `POST /tenants/invitations/accept`
Accepts an invitation to join an existing catering tenant.
- **Auth:** Authenticated
- **Request Body:**
```json
{
  "invitationToken": "raw_or_hashed_token_string"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "tenantId": "9c8b7a6f-...",
    "tenantName": "Shree Ganesh Catering",
    "role": "MANAGER"
  }
}
```

### `GET /tenants/:tenantId/entitlements`
Returns the active feature flags and limits for the tenant.
- **Auth:** Authenticated (Any active member)
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "planCode": "PROFESSIONAL",
    "subscriptionStatus": "TRIAL",
    "trialDaysRemaining": 29,
    "features": {
      "checklistModule": true,
      "staffAssignmentModule": true,
      "maxActiveEvents": 100,
      "customBranding": true
    }
  }
}
```

---

## 4. Inquiries & Conversion Pipeline

### `GET /inquiries`
Lists inquiries for the active tenant with status filtering.
- **Auth:** Authenticated
- **Query Params:** `status`, `eventDateFrom`, `eventDateTo`, `page`, `limit`
- **Response (200 OK):**
```json
{
  "success": true,
  "data": [
    {
      "id": "7b8a9c0d-...",
      "inquiryNumber": "INQ-2026-0012",
      "customerName": "Rahul Kadam",
      "customerPhone": "+919765432100",
      "eventDate": "2026-12-15",
      "eventTimeSlot": "LUNCH",
      "eventType": "WEDDING",
      "guestCount": 400,
      "venueName": "Mahalaxmi Lawns, Pune",
      "status": "NEW_INQUIRY",
      "leadSource": "PORTAL",
      "createdAt": "2026-11-01T08:30:00Z"
    }
  ],
  "meta": { "total": 1, "page": 1, "limit": 20, "totalPages": 1 }
}
```

### `POST /inquiries`
Creates a manual inquiry from a phone call, WhatsApp chat, or walk-in.
- **Auth:** Authenticated (Role: `OWNER`, `ADMIN`, `MANAGER`)
- **Request Body:**
```json
{
  "customerName": "Anita Deshmukh",
  "customerPhone": "+919822334455",
  "eventDate": "2026-12-20",
  "eventTimeSlot": "DINNER",
  "eventType": "RECEPTION",
  "guestCount": 250,
  "venueName": "Vaikunth Banquet Hall",
  "venueAddress": "Karve Road, Pune",
  "selectedPackageId": "pkg-123-...",
  "leadSource": "DIRECT_CALL",
  "notes": "Prefers Maharashtrian vegetarian banquet"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "id": "8c9d0e1f-...",
    "inquiryNumber": "INQ-2026-0013",
    "status": "NEW_INQUIRY"
  }
}
```

### `POST /inquiries/:id/convert`
Transitions an inquiry into a confirmed booking.
- **Auth:** Authenticated (Role: `OWNER`, `ADMIN`, `MANAGER`)
- **Request Body:**
```json
{
  "advancePaymentAmount": 25000.00,
  "paymentMethod": "UPI",
  "paymentReference": "UPI/6312891289",
  "notes": "Advance received during hall visit"
}
```
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "bookingId": "3d4e5f6a-...",
    "bookingNumber": "BK-2026-0005",
    "inquiryStatus": "CONFIRMED",
    "bookingStatus": "CONFIRMED",
    "totalAmount": 125000.00,
    "advanceAmount": 25000.00,
    "balanceAmount": 100000.00
  }
}
```

---

## 5. Quotation Engine & PDF Generation

### `POST /inquiries/:id/quotations`
Calculates and persists a versioned quotation snapshot.
- **Auth:** Authenticated (Role: `OWNER`, `ADMIN`, `MANAGER`)
- **Request Body:**
```json
{
  "perPlateRate": 450.00,
  "guestCount": 250,
  "packageId": "pkg-123-...",
  "addOns": [
    {
      "description": "Live Jalebi Counter",
      "quantity": 250,
      "unitPrice": 40.00
    },
    {
      "description": "Transport & Cutlery Setup",
      "quantity": 1,
      "unitPrice": 5000.00
    }
  ],
  "discountAmount": 5000.00,
  "taxRatePercentage": 5.00,
  "validUntil": "2026-11-20",
  "termsAndConditions": "Standard 50% advance before event date."
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "quotationId": "9e0f1a2b-...",
    "versionNumber": 1,
    "subtotalAmount": 127500.00,
    "discountAmount": 5000.00,
    "taxableAmount": 122500.00,
    "taxAmount": 6125.00,
    "totalAmount": 128625.00,
    "status": "SENT"
  }
}
```

### `GET /quotations/:id/pdf`
Streams the generated, branded PDF document for the quotation.
- **Auth:** Authenticated
- **Response (200 OK):** `application/pdf` binary stream with `Content-Disposition: attachment; filename="Caterly_Quotation_BK-2026-0005.pdf"`

---

## 6. Manual Payment Ledger

### `POST /bookings/:id/payments`
Records an offline payment receipt.
- **Auth:** Authenticated (Role: `OWNER`, `ADMIN`, `MANAGER`)
- **Request Body:**
```json
{
  "amount": 25000.00,
  "paymentType": "ADVANCE",
  "paymentMethod": "UPI",
  "paymentReference": "UPI/3091823901",
  "paymentDate": "2026-11-01",
  "notes": "Advance token via Google Pay"
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "paymentId": "5f6a7b8c-...",
    "receiptNumber": "REC-2026-0004",
    "recordedAmount": 25000.00,
    "totalBookingAmount": 128625.00,
    "totalPaidToDate": 50000.00,
    "remainingBalance": 78625.00
  }
}
```

---

## 7. Public Booking Portal Endpoints (Unauthenticated)

### `GET /public/caterers/:slug`
Fetches public profile, menu catalog, and published packages for a caterer.
- **Auth:** Public
- **Rate Limit:** 60 requests / minute / IP
- **Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "businessName": "Patil Caterers Pune",
    "logoUrl": "https://cdn.caterly.app/logos/patil.png",
    "tagLine": "Authentic Maharashtrian & North Indian Feasts",
    "description": "Serving memorable feasts across Pune and PCMC since 2012.",
    "serviceLocations": ["Pune", "PCMC", "Talegaon"],
    "contactWhatsApp": "+919876543210",
    "showPricing": true,
    "packages": [
      {
        "id": "pkg-wedding-royal",
        "name": "Royal Wedding Feast",
        "pricePerPlate": 550.00,
        "minGuests": 100,
        "sampleDishes": ["Paneer Pasanda", "Shrikhand Puri", "Dal Tadka", "Jeera Rice"]
      }
    ]
  }
}
```

### `POST /public/caterers/:slug/inquiries`
Accepts a customer event inquiry from the public web page.
- **Auth:** Public (Rate-limited, anti-spam challenge verified)
- **Request Body:**
```json
{
  "customerName": "Pooja Joshi",
  "customerPhone": "+919855443322",
  "eventDate": "2026-12-25",
  "eventTimeSlot": "LUNCH",
  "eventType": "BIRTHDAY",
  "guestCount": 80,
  "venueCity": "Kothrud, Pune",
  "menuPreference": "Vegetarian high tea with live chaat counter",
  "notes": "Require Jain food option for 10 elders",
  "consent": true
}
```
- **Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "inquiryReference": "INQ-2026-0014",
    "message": "Thank you! Your inquiry has been sent to Patil Caterers Pune. They will contact you shortly."
  }
}
```

---

## 8. Super Admin Operations (`Caterly Admin`)

### `GET /admin/tenants`
Filterable listing of all registered catering businesses.
- **Auth:** Privileged Super Admin Bearer JWT
- **Query Params:** `search`, `plan`, `businessStatus`, `page`, `limit`

### `PATCH /admin/tenants/:id/business-status`
Suspends or reactivates a tenant.
- **Auth:** Super Admin
- **Request Body:**
```json
{
  "status": "SUSPENDED",
  "reason": "Payment dispute / Terms violation"
}
```

### `POST /admin/tenants/:id/access-overrides`
Applies an administrative access override (`FORCE_ENABLE` or `FORCE_DISABLE`).
- **Auth:** Super Admin
- **Request Body:**
```json
{
  "overrideType": "FORCE_ENABLE",
  "grantedPlanCode": "PROFESSIONAL",
  "reason": "Complimentary pilot sponsor",
  "expiresAt": "2027-01-01T00:00:00Z"
}
```

---

## 9. Machine-Readable Error Codes Directory

| Error Code | HTTP Status | Description & Localized Handling |
|---|---|---|
| `AUTH_OTP_INVALID` | 400 | Code does not match or has already been used. |
| `AUTH_OTP_EXPIRED` | 400 | OTP code expired (> 5 minutes). Request new code. |
| `AUTH_OTP_RATE_LIMITED` | 429 | Too many attempts. Resend cooldown active. |
| `TENANT_SUSPENDED` | 403 | Caterer account is suspended by Super Admin. Read-only / support screen shown. |
| `ENTITLEMENT_EXPIRED` | 403 | Trial or paid subscription expired. Direct to renewal. |
| `ENTITLEMENT_LIMIT_EXCEEDED` | 403 | Plan limit reached (e.g. max active events). Prompt to upgrade. |
| `QUOTATION_LOCKED` | 409 | Quotation version is already accepted and cannot be modified directly. |
| `RESOURCE_NOT_FOUND` | 404 | Entity does not exist or does not belong to active tenant. |
| `VALIDATION_FAILED` | 422 | Input payload failed Zod schema validation checks. |

