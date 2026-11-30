import { describe, expect, it } from "vitest";
import { clampPage, parsePageSize } from "./paging";

describe("paging", () => {
  it("parsePageSize chỉ nhận 50/100/300/500", () => {
    expect(parsePageSize("300", 50)).toBe(300);
    expect(parsePageSize("77", 300)).toBe(300);
    expect(parsePageSize(undefined, 300)).toBe(300);
    expect(parsePageSize(["100"], 50)).toBe(100);
  });
  it("clampPage giới hạn trong khoảng trang", () => {
    expect(clampPage("5", 3)).toBe(3);
    expect(clampPage("0", 3)).toBe(1);
    expect(clampPage("2", 3)).toBe(2);
    expect(clampPage("abc", 3)).toBeNull();
    expect(clampPage("", 3)).toBeNull();
  });
});
