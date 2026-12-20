
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Layout() {
  const { profile, role, signOut } = useAuth();

  const links = [
    { to: "/dashboard", label: "Dashboard" },
    { to: "/requests", label: "Requests" },
    { to: "/donors", label: "Donors" },
    { to: "/inventory", label: "Inventory" },
    { to: "/transportation", label: "Transportation" },
    { to: "/reports", label: "Reports" },
    ...(role === "admin" ? [{ to: "/admin/users", label: "Users" }] : []),
  ];

  const linkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive
      ? "bg-red-50 text-red-700"
      : "text-slate-600 hover:bg-slate-100"
    }`;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-6">
            <span className="text-xl font-bold text-red-700">
              BloodLink
            </span>

            <nav className="flex flex-wrap gap-1">
              {links.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={linkClass}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3 text-sm">
            <span className="text-slate-600">
              {profile?.full_name}{" "}
              <span className="text-slate-400">({role})</span>
            </span>

            <button
              onClick={signOut}
              className="rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-50"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <Outlet />
    </div>
  );
}
