# Rule: No Scaling or Translate Hovers

> Canonical source: `docs/DESIGN_SYSTEM.md` §1 (`.btn-morph`) and §4 rule 5. If this rule and the design system disagree, the design system wins.

Never use `scale-*` or `translate-*` CSS classes on hover or active states (`hover:scale-*`, `group-hover:-translate-y-*`, etc.) for any elements, buttons, or cards in Finali.

Interactive buttons should morph their `border-radius` via `.btn-morph` (`0px` sharp box to `40px` pill on hover) or switch background/border/opacity on hover, never scale or shift position in space.

Static layout positioning transforms (such as `top-1/2 -translate-y-1/2` to center an icon inside an input) are allowed.
