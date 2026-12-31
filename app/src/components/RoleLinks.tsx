import Link from "next/link";

const roles = [
  { href: "/organizer", label: "Organizer", task: "Manage campaigns" },
  { href: "/promoter", label: "Promoter", task: "Claim commissions" },
  { href: "/auditor", label: "Auditor", task: "Inspect totals" },
  { href: "/public", label: "Public view", task: "Browse campaigns" },
];

export function RoleLinks({ pathname, home = false }: { pathname?: string; home?: boolean }) {
  return (
    <nav aria-label="Roles" className={home ? "role-links home-links" : "role-links"}>
      {roles.map(({ href, label, task }) => (
        <Link key={href} href={href} aria-current={pathname?.startsWith(href) ? "page" : undefined} title={task}>
          {home && (
            <span className="role-task" aria-hidden="true">
              {task}
            </span>
          )}
          <span className="role-label">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
