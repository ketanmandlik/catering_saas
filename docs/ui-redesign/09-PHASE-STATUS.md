# Redesign status · 3 December 2026

**Planning package ready for review. Implementation awaits explicit approval of this redesign.** Earlier authorization for the functional pilot applies to a different scope. Source reviewed at local base ec09d1f plus the current working tree. This is a source-based UI audit and design proposal. The generated photograph and seven boards are review artifacts, not live captures.

| Phase | Status | Evidence / next action |
|---|---|---|
| 0 · Audit and baseline | Source inventory complete; runtime baselines pending | [Audit](00-EXISTING-UI-AUDIT.md). After approval, snapshot tracked and untracked functional work, baseline J1/J2 and capture devices/web before changing styles. |
| 1 · Foundations | Proposed | [Design system](02-DESIGN-SYSTEM.md). Approve palette and compare sample typography in all three native languages. |
| 2 · Public site | Proposed | [Public plan](04-PUBLIC-WEBSITE-UI-PLAN.md). Build sparse tenant first, then add data-backed sections. |
| 3 · Mobile home and navigation | Proposed | [Mobile plan](03-MOBILE-APP-UI-PLAN.md). Verify scoped stack and role-specific Home. |
| 4 · Remaining mobile routes | Proposed | Same screen sheets. Work in identity, catalog and event-operation slices. |
| 5 · Admin | Proposed | [Admin plan](05-ADMIN-DASHBOARD-UI-PLAN.md). Cover four views and six dialog variants. |
| 6 · Refinement | Proposed | [Motion and accessibility](06-MOTION-DESIGN-SYSTEM.md). Capture both native OSes and both web engines. |
| 7 · Sign-off | Proposed | [Regression checklist](08-FUNCTIONAL-REGRESSION-CHECKLIST.md). Verify both complete journeys and link baseline/final evidence. |

## Approval record

Planning verification matched all 17 route names to the native stack and checked the local document/asset links. The standalone concept gallery rendered in headless Chromium at 320, 390 and 1440 CSS pixels, with all seven boards present, images loaded and no page overflow. These checks apply to the review artifacts. Runtime UI baseline, screen-reader checks and functional sign-off are still Phase 0–7 work.

- [ ] Owner accepts the platform-specific compositions and proposed revised brand tokens. [Seven annotated boards](visual-concepts/index.html)
- [ ] Owner accepts the data-dependent storefront, including a text-led minimal profile and omission of unsupported Services/Festive/Why choose us sections.
- [ ] Owner accepts the existing mobile stack and admin view structure, the single-form public flow, and retention of source/package semantics.
- [ ] Owner accepts the phased release/rollback criteria and device/accessibility verification. [Execution roadmap](07-IMPLEMENTATION-ROADMAP.md)

## Open items for implementation

| Item | Owner / resolution |
|---|---|
| Source-only findings, no fresh screenshots of running apps/AT traces in this planning pass | Implementation engineer captures real baselines in Phase 0. Use existing read-only evidence in [project phase status](../PHASE-STATUS.md) for historical context. |
| Native Android, physical-device and staging acceptance previously outstanding | QA records device/build evidence before native sign-off. Use local synthetic data for development where staging is unavailable. |
| Business photo rights, no field for captions, focal point, services, festive taxonomy, verified metrics or other social links | Caterer supplies factual description and permitted photos using today's profile. Missing sections remain omitted. Separate decision for any structured public content. |
| Current package selector drops tracking when replacing the query | Preserve the observed URL/payload in this scope. Product owner can consider a separate attribution correction. |
| Fonts named in current design tokens, no matching bundled UI font set | Design/engineering verify licensed local assets and Marathi/Hindi rendering, otherwise use platform fallbacks. |
| Existing mobile dependency findings and old architecture | Retain current dependency set for the base design. Dependency remediation and hosted pilot use their existing project workstreams. |

**Next action on approval:** follow Phase 0 in [the central roadmap](07-IMPLEMENTATION-ROADMAP.md). Record date, approval scope, baseline identifier, test evidence and outstanding blockers here after each phase. The application pilot remains tracked in [the pilot runbook](../PILOT-RUNBOOK.md).
