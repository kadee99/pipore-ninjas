import { test, expect } from "vitest";
import { product } from "../server/extract";
import { urls } from "../server/example";
function parse(s: string) {
  return product(urls[0], s, {}, "test", "store", "1").p;
}
test("only primary product, no related stock or negative savings", () => {
  const p = parse(
    "# TCL 55P7L QLED TV\nRs.161,500 Save Rs.-161,500\n## Looking for alternatives?\nSold Out\nRs.127,500",
  );
  expect(p.pricePkr.value).toBe(161500);
  expect(p.stock.status).toBe("unknown");
});
test("strike-through, separated model, restock widget", () => {
  const p = parse(
    '# TCL 55" P7L 4K QLED Google TV\n~~Rs.165,400.00~~ Rs.157,000.00\nSKU: 55P7L\nAvailability: In Stock\nNotify me when back in stock',
  );
  expect([p.modelNormalized.value, p.pricePkr.value, p.stock.value]).toEqual([
    "55P7L",
    157000,
    "in_stock",
  ]);
});
test("refuse conflicting prices and SKU conflicts", () => {
  expect(parse("# TCL 55P7L TV\nRs.142000\nRs.141000").pricePkr.status).toBe(
    "conflict",
  );
  expect(() => parse("# TCL 55P7L TV\nSKU: 55P6L")).toThrow();
});
