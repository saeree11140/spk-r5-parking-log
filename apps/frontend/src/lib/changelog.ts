export interface ChangelogSection {
  /** "เพิ่ม", "เปลี่ยน", "แก้ไข"…; null for items before any `###`. */
  title: string | null;
  items: string[];
}

export interface ChangelogRelease {
  version: string;
  date: string | null;
  sections: ChangelogSection[];
}

const RELEASE_HEADING =
  /^##\s+(\d+\.\d+\.\d+)(?:\s+-\s+(\d{4}-\d{2}-\d{2}))?\s*$/;

/**
 * Reads CHANGELOG.md: `## 1.1.0 - 2026-11-29` starts a release, `### title`
 * a section, `- text` an item. Anything else (the intro) is skipped.
 */
export function parseChangelog(markdown: string): ChangelogRelease[] {
  const releases: ChangelogRelease[] = [];

  for (const rawLine of markdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    const heading = RELEASE_HEADING.exec(line);
    if (heading) {
      releases.push({
        version: heading[1]!,
        date: heading[2] ?? null,
        sections: [],
      });
      continue;
    }

    const release = releases.at(-1);
    if (!release) continue;

    if (line.startsWith("### ")) {
      release.sections.push({ title: line.slice(4).trim(), items: [] });
    } else if (line.startsWith("- ")) {
      let section = release.sections.at(-1);
      if (!section) {
        section = { title: null, items: [] };
        release.sections.push(section);
      }
      section.items.push(line.slice(2).trim());
    }
  }

  return releases;
}
