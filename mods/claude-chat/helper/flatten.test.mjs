import { test } from "node:test";
import { expect } from "../../../test-support/expect.js";
import { flattenSvg } from "./flatten.mjs";

test("a var() with a definition becomes that color", () => {
  expect(flattenSvg('<svg style="--bg:#112233"><rect fill="var(--bg)"/></svg>')).toBe('<svg style=""><rect fill="#112233"/></svg>');
});

test("a var() chain resolves through each name", () => {
  const svg = '<svg style="--fg:#abcdef"><style>svg { --_text: var(--fg); }</style><text fill="var(--_text)"/></svg>';
  expect(flattenSvg(svg)).toBe('<svg style=""><style>svg {  }</style><text fill="#abcdef"/></svg>');
});

test("a var() with no definition uses its fallback", () => {
  expect(flattenSvg('<svg style="--fg:#010203"><p fill="var(--muted, var(--fg))"/></svg>')).toBe('<svg style=""><p fill="#010203"/></svg>');
});

test("color-mix of white 50% and black is #808080", () => {
  expect(flattenSvg('<svg style="--fg:#ffffff;--bg:#000000"><p fill="color-mix(in srgb, var(--fg) 50%, var(--bg))"/></svg>')).toBe('<svg style=""><p fill="#808080"/></svg>');
});

test("color-mix of 25% #ff0000 into #0000ff is #4000bf", () => {
  expect(flattenSvg('<svg><p fill="color-mix(in srgb, #ff0000 25%, #0000ff)"/></svg>')).toBe('<svg><p fill="#4000bf"/></svg>');
});

test("a var() with no definition and no fallback becomes none", () => {
  expect(flattenSvg('<svg><p fill="var(--nope)"/></svg>')).toBe('<svg><p fill="none"/></svg>');
});

test("a font @import whose address holds semicolons is removed whole", () => {
  const svg = "<svg><style>\n  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&amp;display=swap');\n  text { fill: #000000; }\n</style></svg>";
  expect(flattenSvg(svg)).toBe("<svg><style>\n  text { fill: #000000; }\n</style></svg>");
});

test("the font @import is removed, so nothing is fetched", () => {
  const svg = "<svg><style>\n  @import url('https://fonts.googleapis.com/css2?family=Inter');\n  text { font-family: 'Inter'; }\n</style></svg>";
  expect(flattenSvg(svg)).toBe("<svg><style>\n  text { font-family: 'Inter'; }\n</style></svg>");
});

test("text in a diagram label that says var(x) is left alone", () => {
  expect(flattenSvg('<svg style="--fg:#010203"><text fill="var(--fg)">call var(x) here --force: yes</text></svg>'))
    .toBe('<svg style=""><text fill="#010203">call var(x) here --force: yes</text></svg>');
});
