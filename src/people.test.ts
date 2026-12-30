import { expect, it } from "vitest";
import { finds } from "./people";

const hope = "Hope Tenant Rental_921 A · 921 North Alder Street A, Tacoma (425) 555-0106";
it("finds someone by address, name or number", () => {
  for (const t of ["921", "921 N Alder St", "alder", "hope", "ald hope", "425 555-0106", "5550106", "0106", ""]) expect(finds(t, hope), t).toBe(true);
  for (const t of ["92 oak", "lder", "21", "5550107", "hope pine"]) expect(finds(t, hope), t).toBe(false);
});
it("a street word on its own still has to match", () => {
  expect(finds("north", hope)).toBe(true);
  expect(finds("south", hope)).toBe(false);
});
