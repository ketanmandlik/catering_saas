# Motion and runtime choices

Motion tells users what opened, what received focus and which action is in progress. Query completion, validation, permission changes and form submission stay independent of animation callbacks.

## Motion tokens

| Token | Duration | Easing / range |
|---|---|---|
| instant | 0ms | Immediate checked/disabled/focus state and reduced motion |
| feedback | 90–120ms | ease-out, cubic-bezier(.2,0,0,1), tint or opacity |
| enter | 180–220ms | cubic-bezier(.2,.75,.25,1), 4–8px/dp travel |
| exit | 120–160ms | cubic-bezier(.4,0,1,1), shorter return |
| editorial | 280–360ms | cubic-bezier(.16,1,.3,1), ≤10px travel |
| stagger | 35ms between items | First three visible items only, never extend the user's wait to act |

## Trigger and fallback matrix

| Platform and trigger | Default | Reduced motion, low-power or interrupted behavior |
|---|---|---|
| Native push/back/gesture | Use current native stack default, including interactive iOS back and Android system back. Leave duration OS-controlled. | Read AccessibilityInfo.isReduceMotionEnabled and subscribe to reduceMotionChanged. Select supported stack option `animation: 'none'` where needed. Preserve system gestures. No additional page entrance over a native push. |
| Native tap / initial cards | Tint on press-in, 90ms release. Where it helps grouping, fade and translate one initial group 4dp in 180ms. | Immediate tint. Never replay on 60s reminder polling, scroll recycling, tenant switch or financial refetch. |
| Short option sheet / modal | If introduced as visual wrapper, bottom surface translate 12dp + fade 200ms, exit 140ms. Native Alert/share/picker use OS transitions. | No travel. Initial focus, announced title, close control, hardware Back, focus return and unchanged setter. Keep inline control when accessible parity is uncertain. |
| Native expand/collapse | On intentional tap, update accessibility expanded state immediately. Fade content 120ms after geometry settles. | Immediate disclosure. Avoid layout animation of long lists or financial inputs; retain mounted drafts and focused fields. |
| Public hero / section | SSR text and photo visible at first paint. A small supporting line can enter over 280ms once. Optional intersection-triggered 6px reveal on short below-fold groups, 200ms with capped stagger. | Server HTML visible if scripts fail. Native scroll, no initial zero-opacity LCP element. Disable reveals on reduced motion and narrow low-end devices. |
| Public image/service interaction | On fine-pointer hover, optional contained image scale 1 → 1.015 over 220ms; focus uses ring without movement. Ditto for an eligible service link. | Static image and links. Parallax was considered: a naturally scrolling, cropped image gives the intended depth on the supplied 800px media. Leave scroll-linked parallax off. |
| Public anchor | Browser anchor with CSS smooth scroll in normal mode and scroll-margin under navigation. Content/target accessible immediately, destination focus for keyboard-tested disclosure links. | `scroll-behavior: auto`. Fragment, history and incoming source/pkg query survive ordinary anchor clicks. |
| Admin rail / compact disclosure | User-triggered collapse, 160ms label fade, change rail width once; slide compact overlay 8px over 180ms when used. | Instant change, focus stays on toggle. Preserve selected view and dialog owner. |
| Admin dialog / focus / content | Native dialog opens synchronously then opacity + 4px over 160ms. Busy/disabled guard immediate. Hover tint 100ms, keyboard ring immediate. Crossfade initial skeleton to real data 120ms at most. | Dialog focus and Escape logic run immediately. Render actual zero as zero. Keep prior data on refetch where the original view does. |

Use static placeholders with one accessible loading announcement. Avoid repeating shimmer, bouncing indicators, splash delays, number counters and decorative loops. Named values belong in shared tokens and a CSS reduced-motion rule. Native uses equivalent Easing/Animated values. Start with motion disabled until preference has been read; OS preference changes take effect while a screen is open.

## Compatibility decision

- **Native.** RN 0.74.1, Hermes enabled, Android newArchEnabled=false, minSdk 24, target/compile 34; iOS Podfile floor 15.0. Existing React Navigation 6 native-stack and built-in Animated (opacity/transform with native driver) meet the brief. The 4.x Reanimated line requires New Architecture. The 3.x Paper table includes RN 0.74 for the latest patch of 3.16.x, but 3.x is no longer actively maintained. Prefer the existing stack with zero added native modules. If a later measured interaction truly needs worklets, evaluate an exact patch on both devices and reproduce release builds before adoption. Keep existing Babel API URL plugin. [Native stack v6](https://reactnavigation.org/docs/6.x/native-stack-navigator/) · [3.x compatibility](https://docs.swmansion.com/react-native-reanimated/docs/3.x/guides/compatibility/) · [4.x architecture requirement](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/)
- **Web.** Motion for React supports React ≥18.2, so both app runtimes qualify. The proposed fades, hovers and one-time reveals fit CSS and optional IntersectionObserver. Retain server-first Next rendering. Admin already renders SVG paths, HTML tables and native dialogs. No charting package is present and the four current counts have no historical dimension. No Tailwind/component framework is required. [Motion installation](https://motion.dev/docs/react-installation)
- **Icons.** Retain current SVG renderer on admin, standardize optical weight and use only meaningful icons. A few bundled local assets plus native back suffice on mobile. Lucide's native adapter needs react-native-svg, absent from the mobile manifest. Budget and build-test that dependency only if the approved icon inventory grows beyond local assets. [Lucide native dependencies](https://lucide.dev/guide/react-native/getting-started)

## Performance acceptance

Aim for 60fps on a representative low/mid-range Android device, 16.7ms frame budget; trace the calendar→booking push, keyboard entry, selection sheet and checklist toggle in a release build. Avoid JS timers driving per-frame layout, per-row animations on polling, or multiple simultaneous offscreen effects. Test with animation scale zero, reduced motion and screen reader. Investigate repeated dropped frames or missed taps before rollout.

Baseline and compare public/administrative JS transfer, hydration and long tasks under the same cold-cache mobile profile. Proposed design budget ≤10KiB incremental compressed JS per web entry; CSS and server-rendered sections usually suffice. For eligible field data, target p75 LCP ≤2.5s, INP ≤200ms and CLS ≤0.1. Before field samples exist, record comparable lab LCP/CLS and scripted interaction timings, keeping production field measurements pending. Preserve intrinsic photo dimensions and avoid extra per-tenant requests for conditional sections. [Core Web Vitals](https://web.dev/articles/vitals)
