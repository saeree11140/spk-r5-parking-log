import { Link } from "@tanstack/react-router";

import { usePageTitle } from "@/lib/use-page-title";

export function NotFoundMessage({
  description,
  linkLabel,
  title,
  to,
}: {
  description: string;
  linkLabel: string;
  title: string;
  to: "/" | "/login";
}) {
  usePageTitle(title);

  return (
    <div className="page-stack">
      <header className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </header>
      <div>
        <Link className="button button--primary" to={to}>
          {linkLabel}
        </Link>
      </div>
    </div>
  );
}
