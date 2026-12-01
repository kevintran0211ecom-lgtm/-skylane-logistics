import { describe, expect, it } from "vitest";
import { crc32, createZip, uniqueFileNames } from "./zip";

const enc = new TextEncoder();

describe("createZip — đóng gói nhiều file", () => {
  it("crc32 chuẩn", () => {
    expect(crc32(enc.encode("123456789"))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array(0))).toBe(0);
  });

  it("cấu trúc zip đọc lại được: số file, tên UTF-8, dữ liệu, CRC", () => {
    const files = [
      { name: "Bảng kê SKL116.xlsx", data: enc.encode("hello"), date: new Date("2026-12-01T06:00:00Z") },
      { name: "b.xlsx", data: enc.encode("world!") },
    ];
    const z = createZip(files);
    const v = new DataView(z.buffer);
    const eocd = z.length - 22;
    expect(v.getUint32(eocd, true)).toBe(0x06054b50);
    expect(v.getUint16(eocd + 10, true)).toBe(2);
    let cd = v.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    const got: { name: string; text: string; crc: number }[] = [];
    for (let i = 0; i < 2; i++) {
      expect(v.getUint32(cd, true)).toBe(0x02014b50);
      expect(v.getUint16(cd + 8, true) & 0x0800).toBe(0x0800);
      const n = v.getUint16(cd + 28, true);
      const size = v.getUint32(cd + 20, true);
      const local = v.getUint32(cd + 42, true);
      const name = dec.decode(z.subarray(cd + 46, cd + 46 + n));
      const start = local + 30 + v.getUint16(local + 26, true);
      got.push({ name, text: dec.decode(z.subarray(start, start + size)), crc: v.getUint32(cd + 16, true) });
      cd += 46 + n;
    }
    expect(got.map((g) => [g.name, g.text])).toEqual([
      ["Bảng kê SKL116.xlsx", "hello"],
      ["b.xlsx", "world!"],
    ]);
    expect(got[0].crc).toBe(crc32(enc.encode("hello")));
    // 06:00 UTC = 13:00 giờ VN
    expect(v.getUint16(10, true) >> 11).toBe(13);
  });

  it("tên file an toàn & không trùng", () => {
    expect(uniqueFileNames(["A/B.xlsx", "a_B.xlsx", "x", "x", ""])).toEqual(["A_B.xlsx", "a_B (2).xlsx", "x", "x (2)", "file"]);
  });
});
