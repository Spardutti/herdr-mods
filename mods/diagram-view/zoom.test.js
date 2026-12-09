import { test } from "node:test";
import { expect } from "../../test-support/expect.js";
import { MAX_ZOOM, MIN_ZOOM, centered, fitZoom, panBy, zoomAt } from "./zoom.js";

test("fitZoom of a 400x800 diagram in a 1000x800 box is 1", () => {
  expect(fitZoom({ w: 400, h: 800 }, { w: 1000, h: 800 })).toBe(1);
});

test("fitZoom of a 100x50 diagram in a 1000x800 box is capped at 2", () => {
  expect(fitZoom({ w: 100, h: 50 }, { w: 1000, h: 800 })).toBe(2);
});

test("centered puts a 400x800 diagram at zoom 1 in a 1000x800 box at x 300, y 0", () => {
  expect(centered({ w: 400, h: 800 }, { w: 1000, h: 800 }, 1)).toEqual({ x: 300, y: 0, zoom: 1 });
});

test("zoomAt by 2 around point 100,100 from {x 0, y 0, zoom 1} gives {x -100, y -100, zoom 2}", () => {
  expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 2, { x: 100, y: 100 })).toEqual({ x: -100, y: -100, zoom: 2 });
});

test("zoomAt by 2 from zoom 5 stops at MAX_ZOOM 6, and from zoom 0.3 by 0.5 stops at MIN_ZOOM 0.25", () => {
  const top = zoomAt({ x: 0, y: 0, zoom: 5 }, 2, { x: 0, y: 0 }).zoom;
  const bottom = zoomAt({ x: 0, y: 0, zoom: 0.3 }, 0.5, { x: 0, y: 0 }).zoom;
  expect([top, bottom, MAX_ZOOM, MIN_ZOOM]).toEqual([6, 0.25, 6, 0.25]);
});

test("panBy 30, -20 moves {x 5, y 5, zoom 2} to {x 35, y -15, zoom 2}", () => {
  expect(panBy({ x: 5, y: 5, zoom: 2 }, 30, -20)).toEqual({ x: 35, y: -15, zoom: 2 });
});
