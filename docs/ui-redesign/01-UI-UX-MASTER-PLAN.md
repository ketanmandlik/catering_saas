# Caterly · UI/UX modernization master plan

**Approval proposal · 3 December 2026.** A guest deciding whom to contact, a caterer working an event, and an administrator changing access each need a different first impression. Give the guest a sense of the business, the caterer a short path to the next task, and the administrator a clear account of the proposed change.

## Three design decisions

| Platform | Composition | Review question |
|---|---|---|
| Public storefront | Caterer name in an editorial serif on ivory, a single real image when available, generous column spacing and a persistent route to the existing enquiry form. On a sparse profile, the name, location and contact carry the page. | Can a guest tell whose business this is, what information is available and how to send an enquiry on a phone? |
| Caterer workspace | White canvas, dark ink, burgundy for the next meaningful action. A four-value reminder summary and direct access to work queues. On an event, place operational status beside the event and financial balance beside the ledger. | Can an owner find a quote, a manager handle a conflict and assigned staff check off a task with their current permissions? |
| Platform administration | Quiet charcoal rail, tabular numbers, sparse white tables and precise action labels. Treat effective access, subscription status and business status as separate facts. | Can an administrator identify the tenant, understand its access, and review the audited change before committing it? |

[Open the seven annotated concept boards](visual-concepts/index.html). All names, currency examples and metrics on these boards are illustrative. The photo is an AI-generated art-direction reference. Production content comes from the existing public projection.

## Scope and boundaries

The approved legacy brand uses #452829 and white. The proposed burgundy #651D32 offers continuity with the current C mark while distinguishing buttons and editorial headings from charcoal text. Use ivory predominantly on the storefront, white for work surfaces and saffron in small accents. Keep green for functional success. Approve this palette change before updating the canonical brand guide. [System specification](02-DESIGN-SYSTEM.md)

Preserve native stack identities and params, scope resets, input names, validators, mutation closures, query configuration, server calculations, authorization and integration contracts. Backend, schema, native architecture, authentication, deployment and pilot operations are outside this redesign. The sole new product surface is editorial content around the existing public enquiry. Visual disclosures, responsive navigation and accessible feedback are presentation work. Any change to form steps, submission attribution, routes, filtering semantics or API surface needs a separate product decision.

## Implementation ownership

- **One token source.** Extend `packages/ui-tokens` with functional roles for text, surfaces, feedback and motion. Expose web CSS variables from those same values. Preserve existing TypeScript exports and legacy aliases until their final consumer moves. Keep React, native components and browser APIs out of this package.
- **Native presentation.** Extend `apps/mobile/src/ui.tsx` and `screens/operations-ui.tsx`. Leave session, query keys, formatting and mutation ownership in the existing code. Extract a view when repeated or when a large screen benefits from a clear section, passing data and handlers as props. Inline editors retain their key and lifetime. Native back and keyboard behavior are part of acceptance.
- **Public presentation.** Compose the dynamic slug page from server-rendered sections and its current client BookingForm. Select sections from the public response; a single list supplies both rendered sections and nav anchors. Keep directory discovery as the root route. CSS provides the visual system and progressive interaction.
- **Admin presentation.** Retain App's session/view/selected state and existing request effects. Share web primitives across admin views through local elements and CSS. Reuse color/type tokens across the web apps without importing admin components into the portal or mixing React 18/19 runtimes.
- **Dependencies.** Native stack, Animated, existing icon paths, CSS, HTML dialog, tables and details cover the proposed interactions. No new runtime library is needed for the base design. Use platform fonts until a licensed local font and its performance can be verified. [Motion and dependency decision](06-MOTION-DESIGN-SYSTEM.md)

## Release sequence and success

Start with a reproducible baseline, then land foundations and one platform slice at a time. Treat functional comparison as a gate within each slice. The critical handoff is a guest enquiry appearing under the correct business, surviving quotation and conversion, then settling from a completed event. Admin access changes must propagate using the existing service rules. Track baseline and final evidence by test ID, build, viewport/device, language and role. A visual pass alone cannot close a phase.

The [implementation roadmap](07-IMPLEMENTATION-ROADMAP.md) is the execution entry point for a fresh session. The [phase tracker](09-PHASE-STATUS.md) records decisions, evidence and the exact first action after approval.

## Approval requested

1. Adopt burgundy/ivory editorial storefronts and white operational surfaces with the existing C identity.
2. Accept the seven compositions, native stack and single-page inquiry, and admin's two existing navigation destinations.
3. Publish only supported tenant information. Accept the minimal and photo-free storefronts and omit unsupported sections.
4. Accept dependency-light, reduced-motion defaults, phased rollback and evidence gates. Content-sourcing or product behavior changes can be reviewed independently.
