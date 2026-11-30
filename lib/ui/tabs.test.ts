import { describe, expect, it } from "vitest";
import { upsertTab } from "./tabs";

describe("upsertTab", () => {
  it("thêm tab mới vào cuối, cập nhật đường dẫn tab đã có", () => {
    let t = upsertTab([], "/don-hang", "/don-hang");
    t = upsertTab(t, "/bang-ke", "/bang-ke");
    t = upsertTab(t, "/don-hang", "/don-hang?status=Hoàn");
    expect(t).toEqual([{ href: "/don-hang", url: "/don-hang?status=Hoàn" }, { href: "/bang-ke", url: "/bang-ke" }]);
  });
  it("quá số tab tối đa → bỏ tab cũ nhất, không bỏ tab đang mở", () => {
    let t = upsertTab([], "/a", "/a", 2);
    t = upsertTab(t, "/b", "/b", 2);
    t = upsertTab(t, "/c", "/c", 2);
    expect(t.map((x) => x.href)).toEqual(["/b", "/c"]);
    t = upsertTab([{ href: "/c", url: "/c" }, { href: "/a", url: "/a" }], "/c", "/c?x=1", 1);
    expect(t).toEqual([{ href: "/c", url: "/c?x=1" }]);
  });
});
