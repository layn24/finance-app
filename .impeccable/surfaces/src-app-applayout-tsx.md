---
version: 1
slug: "src-app-applayout-tsx"
primary_target: "src/app/AppLayout.tsx"
related_targets: ["src/app/pages/HomePage.tsx","src/index.css"]
---

# App shell + Inicio — rediseño completo

Scope: the whole app's visual world (tokens, shell, navigation, base components), first proven on Inicio, then rolled across every route. Mode: **Operate**. Build path: code-led (chosen sketch `.impeccable/mocks/decision/fusion.html` is the composition to match and the critique reference).

Job: register a gasto right after paying (one hand), see "¿cuánto me queda?", confirm Por revisar. Constraints: PRODUCT.md, CLAUDE.md (≥ 44 px, AA, mobile-first 360–412 px, CSP strict, fonts self-hosted, categories keep their DB colors). Avoid (user): bank-like coldness, gamification, empty minimalism, noisy/overloaded.

## Direction contract

THESIS: The month reads like a banknote. What's left is the denomination — a huge numeral on a flat field whose pigment states how the month is going — and each category is a strip in its own color. Refuses the category default of white cards + one accent + a donut.

OWN-WORLD: Sarchí oxcart enamel pigments on a cool neutral ground: carreta black `#1B1414` (nav, Por revisar band), billete green (on track), naranja (tight), rojo carreta (over / the (+) and every live state), Sarchí yellow (filete, active tab, alerts on dark). One hand-painted wavy filete, only inside the billete. Bricolage Grotesque for numerals and titles, Atkinson Hyperlegible Next for text; tabular figures everywhere. Radii 14–20 px, flat fields, no gradients, no glass.

STORY: In one glance: how much is left this month and whether that's fine (field color + badge text), what's waiting from Gmail, which category is over. Then act: (+) to register, Revisar, or tap a strip.

FIRST VIEWPORT: Top: month title left, ₡/$ segmented toggle right. Billete card full width (≈ 230 px tall): "Te quedan" kicker, ₡ numeral ≈ 58 px, "de ₡X este mes", filete, spent bar with a yellow "today" tick, legend "Gastado … · %" / "Día N de M", state badge top-right ("Vas bien" / "Vas justo" / "Te pasaste"). Below: black Por revisar band with yellow count. Then "Presupuestos / Quedan": strips (category color edge + name + remaining + thin bar), overspent first with ▲ mark and red text. Bottom nav carreta black, red (+) center raised, active tab yellow.

FORM: Fusion requested by the user of the dealt "La rueda de Sarchí" (palette, filete) and the model pick "Billete de colones" (format), the wheel removed as confusing; safer re-roll round 1, grounded card. seed:c44c73eab2e8bdd1

Signature move: the billete changes pigment with the month's state (green → orange → rojo carreta), with an icon + text badge so color is never the only signal. Motion: on saving a gasto the numeral counts down and the matching strip's bar grows; respects prefers-reduced-motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Open decisions

- Dark mode pigments (same world, darker ground) to be tuned in the build; both modes are equal priority.
- Desktop/tablet: SideNav takes the carreta black; billete + strips in two columns at ≥ 1024 px.
