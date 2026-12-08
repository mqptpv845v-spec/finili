/**
 * Finali writes every separating dash as "--", and the pair must never split
 * across two lines. Browsers allow a break straight after a hyphen, so visible
 * copy has to render the pair through <Dash /> (or withDashes() for strings
 * that arrive as data) in src/components/Dash.tsx.
 *
 * This rule catches the one case a reviewer cannot see: a raw "--" sitting in
 * JSX text, which is exactly where a line break can land between the hyphens.
 */

const rule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Render visible double hyphens through <Dash /> so the pair never splits across lines.",
    },
    schema: [],
    messages: {
      raw:
        'Raw "--" in JSX text can break across two lines. Use <Dash /> here, or ' +
        "withDashes() for a string that arrives as data (src/components/Dash.tsx).",
    },
  },
  create(context) {
    return {
      JSXText(node) {
        if (node.value.includes("--")) {
          context.report({ node, messageId: "raw" });
        }
      },
    };
  },
};

const plugin = { rules: { "no-raw-double-dash": rule } };

export default plugin;
