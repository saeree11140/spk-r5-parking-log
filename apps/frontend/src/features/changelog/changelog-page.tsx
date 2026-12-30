import changelogMarkdown from "../../../../../CHANGELOG.md?raw";

import { APP_RELEASE } from "@/lib/app-release";
import { usePageTitle } from "@/lib/use-page-title";
import { parseChangelog } from "@/lib/changelog";

const releases = parseChangelog(changelogMarkdown);

/** "2026-11-29" → "29/11/2569", the date style used across the app. */
function formatReleaseDate(date: string): string {
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${Number(year) + 543}`;
}

export function ChangelogPage() {
  usePageTitle("มีอะไรใหม่");

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>มีอะไรใหม่</h1>
          <p>การเปลี่ยนแปลงของแต่ละเวอร์ชัน ตอนนี้ใช้เวอร์ชัน {APP_RELEASE}</p>
        </div>
      </header>
      <ol className="changelog">
        {releases.map((release) => (
          <li key={release.version}>
            <article aria-label={`เวอร์ชัน ${release.version}`}>
              <h2>
                เวอร์ชัน {release.version}
                {release.date ? (
                  <small>{formatReleaseDate(release.date)}</small>
                ) : null}
              </h2>
              {release.sections.map((section, index) => (
                <section key={section.title ?? index}>
                  {section.title ? <h3>{section.title}</h3> : null}
                  <ul>
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ))}
            </article>
          </li>
        ))}
      </ol>
    </div>
  );
}
