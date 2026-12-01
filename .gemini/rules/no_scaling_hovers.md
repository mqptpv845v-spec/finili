# Rule: No Scaling or Translate Hovers

Never use `scale-*` or `translate-*` CSS classes on hover or active states (`hover:scale-*`, `group-hover:-translate-y-*`, etc.) for any elements, buttons, or cards in Finali.

Interactive buttons should morph their `border-radius` via `.btn-morph` (`0px` sharp box to `40px` pill on hover) or switch background/border/opacity on hover, never scale or shift position in space.

Static layout positioning transforms (such as `top-1/2 -translate-y-1/2` to center an icon inside an input) are allowed.
