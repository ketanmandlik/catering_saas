# Caterly — Feature Matrix, Tiers & Entitlement Specifications

---

## 1. Plan Overview & Target Profiles

| Plan Tier | Target Caterer Profile | Primary Focus |
|---|---|---|
| **Starter** | Solo caterers, small event operators, home chefs | Core business digitization: inquiries, quotes, event calendar, manual payments |
| **Professional** | Growing catering businesses, banquet caterers, multi-person teams | Team collaboration: event checklists, staff scheduling, multi-user mobile access |
| **Business** | Large multi-city caterers, industrial catering companies | Advanced multi-branch operations, complex inventory, AI automation *(Future Scope)* |

---

## 2. Granular Feature Entitlement Matrix

| Platform Module / Feature | Starter | Professional (Trial Default) | Business (Future) |
|---|---|---|---|
| **Business Profile & Branding** | Included | Included | Included |
| **Public Booking Page (`/c/[slug]`)** | Included | Included | Included |
| **Branded QR Standee Generation** | Included | Included | Included |
| **Direct WhatsApp Inquiry Routing** | Included | Included | Included |
| **Customer CRM & Past Event History** | Included | Included | Included |
| **Menu Items & Package Bundles** | Up to 50 items | Unlimited | Unlimited |
| **Pricing Visibility Toggle on Portal** | Included | Included | Included |
| **Manual Inquiry & Lead Tracking** | Included | Included | Included |
| **Booking Operational State Machine** | Included | Included | Included |
| **Quotation Builder & PDF Generator** | Included | Included | Included |
| **Versioned Quotation Snapshots** | Included | Included | Included |
| **WhatsApp Quotation Share Intent** | Included | Included | Included |
| **Manual Payment Ledger & Receipts** | Included | Included | Included |
| **Interactive Event Calendar** | Included | Included | Included |
| **Event Date Conflict Warnings** | Included | Included | Included |
| **Event Checklists & Task Delegation** | ❌ Excluded | ✅ Included | Included |
| **Staff Directory & Scheduling** | ❌ Excluded | ✅ Included | Included |
| **Team Member Mobile Seats** | 1 Active Seat | Up to 5 Seats | Unlimited |
| **Max Concurrent Active Events** | 15 / month | Unlimited | Unlimited |
| **Expense & Profit Margin Tracking** | ❌ Excluded | Later Phase | Later Phase |
| **Automated Payment Gateway** | ❌ Excluded | Future Integration | Future Integration |
| **Raw Material Inventory Management** | ❌ Excluded | ❌ Excluded | Future Scope |
| **AI Banquet Menu Assistant** | ❌ Excluded | ❌ Excluded | Future Scope |

---

## 3. Trial Model & Rules (Section 13)

### 3.1 One Calendar Month Professional Trial
- **Trigger:** Awarded automatically and immediately upon the successful creation of a new catering business (`POST /tenants/register`).
- **Plan Assigned:** **Professional** tier features enabled in full.
- **Duration Calculation:** Exactly one calendar month calculated using business timezone (`Asia/Kolkata` — IST). For example:
  - Registered on `March 15` → Trial ends on `April 15, 23:59:59 IST`
  - Registered on `January 31` → Trial ends on `February 28 (or 29 in leap year), 23:59:59 IST`
- **Trial Abuse Prevention:**
  - Recorded immutably in `tenant_trial_history`.
  - Joining an existing business via invitation (`POST /tenants/invitations/accept`) **never** creates a new tenant or triggers a trial.
  - Re-registering with the same owner phone number flags the account for administrative review.

### 3.2 Trial Expiry Behavior
- **Data Retention Guarantee:** Caterer data (customers, menus, past bookings, quotations, ledger) is never deleted upon trial expiration.
- **Read & Renewal Access:** Caterers retain full read access to historical events, reports, and settings.
- **Mutation Gating:** New inquiry creation, quotation generation, and staff assignments are blocked with `ENTITLEMENT_EXPIRED`.
- **In-App Messaging:** An accessible renewal banner is displayed with offline payment contact details or direct upgrade links.

---

## 4. Subscription States & Tenant Business Status

A tenant's operational status is governed by two independent dimensions:

### 4.1 Business Status (`tenants.business_status`)
- `ACTIVE`: Normal platform operation.
- `SUSPENDED`: Platform administrative suspension (e.g., terms violation, suspected fraud). When suspended, **all** staff members are immediately blocked from business operations.

### 4.2 Subscription Status (`subscriptions.status`)
- `TRIAL`: Within the initial 1-month promotional window.
- `ACTIVE`: Paid subscription in good standing.
- `PAST_DUE`: Payment period elapsed; grace period active (3 days).
- `EXPIRED`: Grace period ended; premium features locked.
- `CANCELLED`: Subscription terminated by tenant or administrator.

---

## 5. Super Admin Overrides & Centralized Evaluation Logic

Super Admins can assign manual overrides to accommodate pilot sponsors, extensions, or account restrictions.

### Override Types (`subscription_overrides.override_type`)
- `NONE`: Standard subscription rules apply.
- `FORCE_ENABLE`: Bypasses trial/paid checks and grants specified plan entitlements until an optional expiration timestamp.
- `FORCE_DISABLE`: Instantly blocks premium mutations regardless of active subscription status.

### Centralized Entitlement Evaluation Algorithm (`EntitlementService`)

```mermaid
flowchart TD
    Start([API Request Arrives]) --> CheckTenantStatus{Tenant Status == SUSPENDED?}
    CheckTenantStatus -- Yes --> DenySuspended[Return 403 TENANT_SUSPENDED]
    CheckTenantStatus -- No --> CheckOverride{Active Subscription Override?}

    CheckOverride -- FORCE_DISABLE --> DenyOverride[Return 403 ENTITLEMENT_FORCE_DISABLED]
    CheckOverride -- FORCE_ENABLE --> GrantOverride[Evaluate Granted Plan Features & Limits]

    CheckOverride -- NONE / Expired --> CheckSubStatus{Subscription Status}

    CheckSubStatus -- TRIAL / ACTIVE --> CheckDate{Current Time <= Expiry Date?}
    CheckDate -- Yes --> GrantPlan[Evaluate Assigned Plan Features & Limits]
    CheckDate -- No --> DenyExpired[Return 403 ENTITLEMENT_EXPIRED]

    CheckSubStatus -- PAST_DUE / EXPIRED / CANCELLED --> DenyExpired

    GrantOverride --> CheckFeatureLimit{Requested Feature in Plan & Within Limit?}
    GrantPlan --> CheckFeatureLimit

    CheckFeatureLimit -- Yes --> Allow[Proceed to Controller Action]
    CheckFeatureLimit -- No --> DenyLimit[Return 403 ENTITLEMENT_LIMIT_EXCEEDED]
```

