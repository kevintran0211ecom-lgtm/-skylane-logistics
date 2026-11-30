import { describe, expect, it } from "vitest";
import { canBootstrapAdmin, parseAdminEmails } from "./bootstrap";

describe("parseAdminEmails", () => {
  it("tách dấu phẩy / khoảng trắng, chữ thường, bỏ trùng, bỏ giá trị không phải email", () => {
    expect(parseAdminEmails(" Boss@SkyLane.vn, ke.toan@skylane.vn ;boss@skylane.vn  abc")).toEqual(["boss@skylane.vn", "ke.toan@skylane.vn"]);
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails("")).toEqual([]);
  });
});

describe("canBootstrapAdmin", () => {
  const list = "boss@skylane.vn";
  it("chỉ email trong danh sách, khi chưa có Admin", () => {
    expect(canBootstrapAdmin("BOSS@skylane.vn", list, false)).toBe(true);
    expect(canBootstrapAdmin("nguoila@gmail.com", list, false)).toBe(false);
  });
  it("đã có Admin → không cấp nữa, kể cả email trong danh sách", () => {
    expect(canBootstrapAdmin("boss@skylane.vn", list, true)).toBe(false);
  });
  it("chưa cấu hình biến môi trường → không ai được tự cấp", () => {
    expect(canBootstrapAdmin("boss@skylane.vn", undefined, false)).toBe(false);
    expect(canBootstrapAdmin(null, list, false)).toBe(false);
  });
});
