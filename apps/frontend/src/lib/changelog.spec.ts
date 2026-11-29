import { describe, expect, it } from "vitest";

import changelogMarkdown from "../../../../CHANGELOG.md?raw";
import backendPackage from "../../../backend/package.json";
import rootPackage from "../../../../package.json";

import { APP_RELEASE } from "./app-release";
import { parseChangelog } from "./changelog";

describe("parseChangelog", () => {
  it("reads releases, sections and items, skipping the intro", () => {
    const releases = parseChangelog(`# มีอะไรใหม่

ย่อหน้าแนะนำ

## 1.1.0 - 2026-11-29

### เพิ่ม

- แนบรูป
- เลขเวอร์ชัน

### แก้ไข

- ปุ่มบันทึก

## 1.0.0
- รายการที่ไม่มีหัวข้อย่อย
`);

    expect(releases).toEqual([
      {
        version: "1.1.0",
        date: "2026-11-29",
        sections: [
          { title: "เพิ่ม", items: ["แนบรูป", "เลขเวอร์ชัน"] },
          { title: "แก้ไข", items: ["ปุ่มบันทึก"] },
        ],
      },
      {
        version: "1.0.0",
        date: null,
        sections: [{ title: null, items: ["รายการที่ไม่มีหัวข้อย่อย"] }],
      },
    ]);
  });
});

// Guards the release step: forget a package.json or the changelog entry and
// CI goes red before anything is deployed.
describe("release bookkeeping", () => {
  it("has every package.json on the same release", () => {
    expect(rootPackage.version).toBe(APP_RELEASE);
    expect(backendPackage.version).toBe(APP_RELEASE);
  });

  it("opens CHANGELOG.md with the current release", () => {
    const [latest] = parseChangelog(changelogMarkdown);

    expect(latest?.version).toBe(APP_RELEASE);
    expect(latest?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(latest?.sections.some(({ items }) => items.length > 0)).toBe(true);
  });
});
