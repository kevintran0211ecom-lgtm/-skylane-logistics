import { describe, expect, it } from "vitest";
import { BANK, BANK_QR_PAYLOAD, crc16, formatStatementNo, overdueDays, overdueLabel, statementName, transferNote } from "./format";

describe("Mã & tên bảng kê", () => {
  it("SKLddMMyyXXXX khớp mẫu hiện tại (SKL2311260002)", () => {
    expect(formatStatementNo("2026-11-23", 2)).toBe("SKL2311260002");
    expect(formatStatementNo("2027-01-05", 1234)).toBe("SKL0501271234");
    expect(() => formatStatementNo("2026-11-23", 10000)).toThrow();
  });
  it("tên = {Tên KH} - {Mã KH} - {Mã bảng kê}", () => {
    expect(statementName(" Chị Thanh ", "SKL116", "SKL2311260002")).toBe("Chị Thanh - SKL116 - SKL2311260002");
  });
});

describe("VietQR MSB", () => {
  it("CRC-16/CCITT-FALSE chuẩn ('123456789' → 29B1)", () => {
    expect(crc16("123456789")).toBe("29B1");
  });
  it("QR mặc định của ngân hàng (nguyên văn từ ảnh MSB cấp): BIN MSB + đúng số TK, số tiền & nội dung để trống, CRC đúng", () => {
    const p = BANK_QR_PAYLOAD;
    expect(p.startsWith("000201")).toBe(true);
    expect(p).toContain("0006" + BANK.bankBin + "0110" + BANK.accountNo);
    expect(p).toContain("5303704" + "5400" + "5802VN"); // VND, thẻ số tiền rỗng → khách tự nhập số tiền
    expect(p).toContain("0800"); // mục đích/nội dung rỗng → khách tự nhập mã bảng kê
    expect(p.slice(-4).toUpperCase()).toBe(crc16(p.slice(0, -4)));
  });
  it("nội dung chuyển khoản bỏ dấu & ký tự đặc biệt", () => {
    expect(transferNote("Đơn #AP1 – tháng 11!")).toBe("Don AP1 thang 11");
  });
  describe("overdueDays — Quá hạn", () => {
    const now = new Date("2026-11-30T03:00:00Z"); // 10:00 30/11 giờ VN
    const st = (issuedAt: string, debtStatus = "xuất bảng kê", status = "ACTIVE") => ({ issuedAt, debtStatus, status });
    it("đếm ngày theo lịch Asia/Saigon", () => {
      expect(overdueDays(st("2026-11-20T02:00:00Z"), now)).toBe(10);
      expect(overdueDays(st("2026-11-29T17:30:00Z"), now)).toBe(0); // 00:30 30/11 giờ VN → trong ngày
      expect(overdueDays(st("2026-11-29T16:59:00Z"), now)).toBe(1); // 23:59 29/11 giờ VN
    });
    it("chỉ tính khi xuất bảng kê / thanh toán 1 phần và bảng kê còn hiệu lực", () => {
      expect(overdueDays(st("2026-11-01T00:00:00Z", "Thanh toán 1 phần"), now)).toBe(29);
      expect(overdueDays(st("2026-11-01T00:00:00Z", "Đã thanh toán"), now)).toBeNull();
      expect(overdueDays(st("2026-11-01T00:00:00Z", "xuất bảng kê", "CANCELLED"), now)).toBeNull();
    });
    it("nhãn & mức cảnh báo", () => {
      expect(overdueLabel(null)).toEqual({ text: "—", tone: "none" });
      expect(overdueLabel(0)).toEqual({ text: "Trong ngày", tone: "normal" });
      expect(overdueLabel(16).tone).toBe("warning");
      expect(overdueLabel(31)).toEqual({ text: "31 ngày", tone: "danger" });
    });
  });
});
