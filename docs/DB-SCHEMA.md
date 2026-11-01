# Caterly — PostgreSQL Database Schema & Persistence Blueprint

**Storage Engine:** PostgreSQL 15+  
**ORM:** TypeORM with versioned migrations (`synchronize: false` in all production and shared environments)  
**Primary Key Standard:** UUID v4 (`gen_random_uuid()`)  
**Timestamp Standard:** UTC ISO-8601 (`TIMESTAMPTZ DEFAULT now()`)  
**Financial Arithmetic Standard:** `NUMERIC(12,2)` (Rupees & Paise) or integer minor units (paise)

---

## 1. Schema Design Principles

1. **Row-Level Tenant Isolation:** Every caterer-owned table includes a foreign key `tenant_id REFERENCES tenants(id) ON DELETE CASCADE`. Composite indexes on `(tenant_id, id)` and `(tenant_id, created_at)` enforce performant, isolated queries.
2. **Separation of Identity from Tenancy:** A `users` record represents a natural person identified by phone number. A user belongs to one or more catering businesses via `tenant_memberships`.
3. **Immutable Snapshots:** Quotations (`quotation_versions`) persist frozen JSON snapshots of menu item prices, discount structures, and tax calculations so historical quotes remain unchanged when live menu prices are updated.
4. **Append-Only Financial Ledger:** Payments (`payment_entries`) are strictly append-only. Cancellations, refunds, and adjustments are recorded as new balancing ledger entries.
5. **Centralized Audit Trails:** Every administrative mutation, subscription status change, and role modification is recorded in `audit_logs` or `subscription_events`.

---

## 2. Complete Entity Specifications

### 2.1 Identity, Authentication & Memberships

#### `users`
Represents an individual person who can log in to Caterly.
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NULL,
    preferred_language VARCHAR(5) NOT NULL DEFAULT 'en', -- 'en', 'mr', 'hi'
    avatar_url VARCHAR(500) NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE', 'SUSPENDED'
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_users_status ON users(status);
```

#### `user_phone_numbers`
Tracks verified phone numbers. One primary phone number per user.
```sql
CREATE TABLE user_phone_numbers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_e164 VARCHAR(20) NOT NULL UNIQUE, -- E.164 formatted (+919876543210)
    is_primary BOOLEAN NOT NULL DEFAULT true,
    verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_phones_user_id ON user_phone_numbers(user_id);
```

#### `otp_challenges`
Tracks OTP requests, expiration, and abuse limits.
```sql
CREATE TABLE otp_challenges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone_e164 VARCHAR(20) NOT NULL,
    hashed_code VARCHAR(255) NOT NULL, -- bcrypt/argon2 hash of 6-digit code
    expires_at TIMESTAMPTZ NOT NULL, -- Current time + 5 minutes
    attempts_count INT NOT NULL DEFAULT 0,
    max_attempts INT NOT NULL DEFAULT 5,
    resend_available_at TIMESTAMPTZ NOT NULL, -- Current time + 60 seconds
    consumed_at TIMESTAMPTZ NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_otp_phone_created ON otp_challenges(phone_e164, created_at DESC);
```

#### `tenants`
Represents a catering business entity.
```sql
CREATE TABLE tenants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(100) NOT NULL UNIQUE, -- Used for public portal caterly.app/c/[slug]
    business_status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'SUSPENDED'
    logo_url VARCHAR(500) NULL,
    address TEXT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL DEFAULT 'Maharashtra',
    postal_code VARCHAR(10) NULL,
    service_radius_km INT NULL DEFAULT 50,
    contact_phone VARCHAR(20) NOT NULL,
    contact_whatsapp VARCHAR(20) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_tenants_slug ON tenants(slug);
CREATE INDEX idx_tenants_business_status ON tenants(business_status);
```

#### `tenant_memberships`
Connects users to tenants with specific operational roles.
```sql
CREATE TABLE tenant_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(30) NOT NULL DEFAULT 'STAFF', -- 'OWNER', 'ADMIN', 'MANAGER', 'STAFF'
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE', 'INACTIVE'
    invited_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_tenant_user UNIQUE(tenant_id, user_id)
);

CREATE INDEX idx_memberships_tenant_id ON tenant_memberships(tenant_id);
CREATE INDEX idx_memberships_user_id ON tenant_memberships(user_id);
```

#### `tenant_invitations`
Time-limited, single-use invitations for onboarding staff and additional owners.
```sql
CREATE TABLE tenant_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    phone_e164 VARCHAR(20) NOT NULL,
    role VARCHAR(30) NOT NULL DEFAULT 'STAFF',
    hashed_token VARCHAR(255) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL, -- 7 days expiry
    accepted_at TIMESTAMPTZ NULL,
    accepted_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    invited_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_invitations_tenant_phone ON tenant_invitations(tenant_id, phone_e164);
```

---

### 2.2 Subscriptions, Plans & Overrides (Section 13)

#### `plans`
SaaS plan definitions.
```sql
CREATE TABLE plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(30) NOT NULL UNIQUE, -- 'STARTER', 'PROFESSIONAL', 'BUSINESS'
    name VARCHAR(100) NOT NULL,
    description TEXT NULL,
    monthly_price_inr NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    annual_price_inr NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### `plan_features`
Specific features and limits configured for each plan.
```sql
CREATE TABLE plan_features (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
    feature_key VARCHAR(60) NOT NULL, -- e.g. 'max_active_events', 'checklist_module', 'staff_assignment_module'
    value_type VARCHAR(20) NOT NULL DEFAULT 'BOOLEAN', -- 'BOOLEAN', 'NUMERIC', 'STRING'
    feature_value VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_plan_feature UNIQUE(plan_id, feature_key)
);
```

#### `subscriptions`
Tracks active tenant subscription or trial lifecycle.
```sql
CREATE TABLE subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    plan_id UUID NOT NULL REFERENCES plans(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'TRIAL', -- 'TRIAL', 'ACTIVE', 'PAST_DUE', 'EXPIRED', 'CANCELLED'
    starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    trial_ends_at TIMESTAMPTZ NULL, -- 1 calendar month from signup
    current_period_ends_at TIMESTAMPTZ NOT NULL,
    cancelled_at TIMESTAMPTZ NULL,
    notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscriptions_status_expiry ON subscriptions(status, current_period_ends_at);
```

#### `tenant_trial_history`
Prevents trial abuse; guarantees each business gets exactly one trial grant.
```sql
CREATE TABLE tenant_trial_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    trial_starts_at TIMESTAMPTZ NOT NULL,
    trial_ends_at TIMESTAMPTZ NOT NULL,
    eligibility_decision VARCHAR(50) NOT NULL DEFAULT 'ELIGIBLE_FIRST_REGISTRATION',
    ip_address VARCHAR(45) NULL,
    metadata JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### `subscription_overrides`
Allows Super Admins to manually override feature access with mandatory audit records.
```sql
CREATE TABLE subscription_overrides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    override_type VARCHAR(20) NOT NULL, -- 'FORCE_ENABLE', 'FORCE_DISABLE'
    granted_plan_id UUID NULL REFERENCES plans(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NULL, -- Optional expiration of override
    revoked_at TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_overrides_tenant_active ON subscription_overrides(tenant_id, revoked_at, expires_at);
```

#### `subscription_events`
Immutable audit log of all subscription and trial lifecycle occurrences.
```sql
CREATE TABLE subscription_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_type VARCHAR(50) NOT NULL, -- 'TRIAL_STARTED', 'TRIAL_EXTENDED', 'PLAN_UPGRADED', 'FORCE_ENABLED', etc.
    previous_status VARCHAR(20) NULL,
    new_status VARCHAR(20) NOT NULL,
    actor_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NULL,
    metadata JSONB NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_sub_events_tenant ON subscription_events(tenant_id, created_at DESC);
```

---

### 2.3 Business Profile, Public Settings & Customer CRM

#### `business_profiles`
Operational configuration for a caterer.
```sql
CREATE TABLE business_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    tag_line VARCHAR(200) NULL,
    description TEXT NULL,
    fssai_license_number VARCHAR(50) NULL,
    gst_number VARCHAR(30) NULL,
    bank_name VARCHAR(100) NULL,
    bank_account_number VARCHAR(50) NULL,
    bank_ifsc VARCHAR(20) NULL,
    upi_id VARCHAR(50) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### `public_page_settings`
Controls the public Caterly Booking web presence (`/c/[slug]`).
```sql
CREATE TABLE public_page_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
    is_published BOOLEAN NOT NULL DEFAULT true,
    show_pricing BOOLEAN NOT NULL DEFAULT false, -- Caterer option to hide package prices
    custom_headline VARCHAR(200) NULL,
    about_text TEXT NULL,
    hero_image_url VARCHAR(500) NULL,
    gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb, -- Array of image URLs
    social_links JSONB NOT NULL DEFAULT '{}'::jsonb, -- Instagram, Facebook, YouTube
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

#### `customers`
Caterer's private CRM database of client contacts.
```sql
CREATE TABLE customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    full_name VARCHAR(120) NOT NULL,
    phone_e164 VARCHAR(20) NOT NULL,
    alternate_phone VARCHAR(20) NULL,
    email VARCHAR(255) NULL,
    address TEXT NULL,
    city VARCHAR(100) NULL,
    notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_tenant_customer_phone UNIQUE(tenant_id, phone_e164)
);

CREATE INDEX idx_customers_tenant_search ON customers(tenant_id, full_name);
```

---

### 2.4 Menus, Dishes & Packages

#### `menu_categories`
Categories organizing food items (e.g., Soups, Starters, Main Course, Breads, Rice, Desserts).
```sql
CREATE TABLE menu_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_menu_cats_tenant_order ON menu_categories(tenant_id, display_order ASC);
```

#### `menu_items`
Master database of dishes and services offered by the caterer.
```sql
CREATE TABLE menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    dietary_type VARCHAR(20) NOT NULL DEFAULT 'VEG', -- 'VEG', 'NON_VEG', 'JAIN', 'VEGAN'
    base_cost_per_plate NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    image_url VARCHAR(500) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_menu_items_tenant_cat ON menu_items(tenant_id, category_id);
```

#### `menu_packages`
Preset or custom packages bundled for specific occasions (e.g., Wedding Deluxe, High Tea).
```sql
CREATE TABLE menu_packages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT NULL,
    price_per_plate NUMERIC(10,2) NOT NULL,
    min_guests INT NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_packages_tenant ON menu_packages(tenant_id);
```

#### `package_items`
Items included within a menu package.
```sql
CREATE TABLE package_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    package_id UUID NOT NULL REFERENCES menu_packages(id) ON DELETE CASCADE,
    item_id UUID NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT,
    is_optional BOOLEAN NOT NULL DEFAULT false,
    extra_charge NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_pkg_items_pkg ON package_items(package_id);
```

---

### 2.5 Inquiries, Bookings & Event Operations

#### `inquiries`
Captures potential business leads from web portal, WhatsApp, phone, or direct walk-ins.
```sql
CREATE TABLE inquiries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    inquiry_number VARCHAR(30) NOT NULL, -- e.g. 'INQ-2026-0001'
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    event_date DATE NOT NULL,
    event_time_slot VARCHAR(20) NOT NULL DEFAULT 'LUNCH', -- 'BREAKFAST', 'LUNCH', 'HIGH_TEA', 'DINNER', 'FULL_DAY'
    event_type VARCHAR(50) NOT NULL, -- 'WEDDING', 'RECEPTION', 'BIRTHDAY', 'CORPORATE', 'POOJA', 'OTHER'
    venue_name VARCHAR(150) NULL,
    venue_address TEXT NULL,
    guest_count INT NOT NULL,
    selected_package_id UUID NULL REFERENCES menu_packages(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'NEW_INQUIRY',
    -- 'NEW_INQUIRY', 'QUOTATION_SENT', 'NEGOTIATION', 'AWAITING_CONFIRMATION', 'CONFIRMED', 'CANCELLED'
    lead_source VARCHAR(30) NOT NULL DEFAULT 'DIRECT_CALL', -- 'PORTAL', 'QR_CODE', 'WHATSAPP', 'DIRECT_CALL', 'WALK_IN'
    source_metadata JSONB NULL, -- e.g. campaign tags, referral name
    notes TEXT NULL,
    consent_obtained BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_tenant_inquiry_num UNIQUE(tenant_id, inquiry_number)
);

CREATE INDEX idx_inquiries_tenant_status ON inquiries(tenant_id, status);
CREATE INDEX idx_inquiries_tenant_date ON inquiries(tenant_id, event_date);
```

#### `bookings`
Operational record created when an inquiry is confirmed by customer commitment or advance deposit.
```sql
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    booking_number VARCHAR(30) NOT NULL, -- e.g. 'BK-2026-0001'
    inquiry_id UUID NULL UNIQUE REFERENCES inquiries(id) ON DELETE SET NULL,
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    event_date DATE NOT NULL,
    event_time_slot VARCHAR(20) NOT NULL,
    event_type VARCHAR(50) NOT NULL,
    venue_name VARCHAR(150) NOT NULL,
    venue_address TEXT NOT NULL,
    venue_map_url VARCHAR(500) NULL,
    guest_count INT NOT NULL,
    selected_package_id UUID NULL REFERENCES menu_packages(id) ON DELETE SET NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'CONFIRMED',
    -- 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    advance_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    balance_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_tenant_booking_num UNIQUE(tenant_id, booking_number)
);

CREATE INDEX idx_bookings_tenant_date ON bookings(tenant_id, event_date);
CREATE INDEX idx_bookings_tenant_status ON bookings(tenant_id, status);
```

#### `events`
Specific day-of-event operational coordination record linked to a confirmed booking.
```sql
CREATE TABLE events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    event_start_time TIMESTAMPTZ NOT NULL,
    event_end_time TIMESTAMPTZ NOT NULL,
    operational_status VARCHAR(30) NOT NULL DEFAULT 'PREPARATION',
    -- 'PREPARATION', 'FOOD_DISPATCHED', 'VENUE_SETUP', 'LIVE_SERVICE', 'TEARDOWN', 'WRAPPED'
    manager_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    special_instructions TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_events_tenant_schedule ON events(tenant_id, event_start_time, event_end_time);
```

---

### 2.6 Quotations & Immutable Version Snapshots

#### `quotation_versions`
Versioned, immutable quotation snapshots.
```sql
CREATE TABLE quotation_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    inquiry_id UUID NULL REFERENCES inquiries(id) ON DELETE CASCADE,
    booking_id UUID NULL REFERENCES bookings(id) ON DELETE CASCADE,
    version_number INT NOT NULL DEFAULT 1,
    status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    -- 'DRAFT', 'SENT', 'ACCEPTED', 'REVISED', 'SUPERSEDED', 'REJECTED'
    per_plate_rate NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    guest_count INT NOT NULL,
    subtotal_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    tax_rate_percentage NUMERIC(5,2) NOT NULL DEFAULT 5.00, -- 5% catering standard
    tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    terms_and_conditions TEXT NULL,
    valid_until DATE NOT NULL,
    snapshot_data JSONB NOT NULL, -- Complete serialized snapshot of items, menu dishes, prices
    created_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_quotation_version UNIQUE(tenant_id, inquiry_id, version_number)
);

CREATE INDEX idx_quotes_tenant_inquiry ON quotation_versions(tenant_id, inquiry_id);
```

#### `quotation_lines`
Individual itemized lines belonging to a quotation version.
```sql
CREATE TABLE quotation_lines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    quotation_version_id UUID NOT NULL REFERENCES quotation_versions(id) ON DELETE CASCADE,
    item_type VARCHAR(30) NOT NULL, -- 'PACKAGE', 'MENU_ITEM', 'ADD_ON', 'TRANSPORT', 'SERVICE_FEE'
    description VARCHAR(200) NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    unit_price NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    line_total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_quote_lines_quote ON quotation_lines(quotation_version_id);
```

---

### 2.7 Manual Payment Ledger

#### `payment_entries`
Append-only ledger recording financial receipts.
```sql
CREATE TABLE payment_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    payment_type VARCHAR(20) NOT NULL DEFAULT 'ADVANCE', -- 'ADVANCE', 'PARTIAL', 'FINAL', 'REFUND', 'ADJUSTMENT'
    amount NUMERIC(12,2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'UPI', -- 'CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE'
    payment_reference VARCHAR(100) NULL, -- e.g. UPI UTR number, Cheque No
    receipt_number VARCHAR(50) NOT NULL, -- e.g. 'REC-2026-0001'
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes TEXT NULL,
    recorded_by_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_tenant_receipt_num UNIQUE(tenant_id, receipt_number)
);

CREATE INDEX idx_payments_tenant_booking ON payment_entries(tenant_id, booking_id);
```

---

### 2.8 Event Checklists & Staff Coordination

#### `event_checklist_items`
Action items necessary for food preparation, transport, and service execution.
```sql
CREATE TABLE event_checklist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(30) NOT NULL DEFAULT 'KITCHEN', -- 'RAW_MATERIALS', 'KITCHEN', 'EQUIPMENT', 'TRANSPORT', 'SERVICE', 'CLEANUP'
    is_completed BOOLEAN NOT NULL DEFAULT false,
    completed_at TIMESTAMPTZ NULL,
    completed_by_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    assigned_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    due_datetime TIMESTAMPTZ NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_checklist_tenant_event ON event_checklist_items(tenant_id, event_id);
```

#### `staff_profiles`
Operational staff database (permanent employees or daily-wage contractors).
```sql
CREATE TABLE staff_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL, -- Null if worker has no login
    full_name VARCHAR(120) NOT NULL,
    phone_e164 VARCHAR(20) NOT NULL,
    staff_role VARCHAR(50) NOT NULL DEFAULT 'WAITER', -- 'HEAD_CHEF', 'ASSISTANT_CHEF', 'SERVICE_CAPTAIN', 'WAITER', 'LOGISTICS'
    daily_wage NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_staff_tenant_active ON staff_profiles(tenant_id, is_active);
```

#### `staff_assignments`
Staff allocated to work specific events.
```sql
CREATE TABLE staff_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    staff_profile_id UUID NOT NULL REFERENCES staff_profiles(id) ON DELETE RESTRICT,
    assigned_role VARCHAR(50) NOT NULL,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ASSIGNED', -- 'ASSIGNED', 'CONFIRMED', 'DECLINED', 'COMPLETED'
    notes TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_staff_event_assignment UNIQUE(event_id, staff_profile_id)
);

CREATE INDEX idx_staff_assign_schedule ON staff_assignments(staff_profile_id, start_time, end_time);
```

---

### 2.9 Centralized Audit Logs

#### `audit_logs`
Cryptographically traceable audit trail of platform activity.
```sql
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NULL REFERENCES tenants(id) ON DELETE CASCADE,
    actor_user_id UUID NULL REFERENCES users(id) ON DELETE SET NULL,
    surface VARCHAR(20) NOT NULL, -- 'MOBILE', 'PORTAL', 'ADMIN', 'SYSTEM'
    action VARCHAR(100) NOT NULL, -- e.g. 'TENANT_SUSPENDED', 'OVERRIDE_GRANTED', 'BOOKING_CANCELLED'
    entity_name VARCHAR(60) NOT NULL,
    entity_id VARCHAR(60) NOT NULL,
    before_state JSONB NULL,
    after_state JSONB NULL,
    ip_address VARCHAR(45) NULL,
    user_agent VARCHAR(255) NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_tenant_created ON audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_entity ON audit_logs(entity_name, entity_id);
```

