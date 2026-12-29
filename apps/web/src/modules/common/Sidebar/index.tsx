import { ChevronUp, House, ListChecks, LogOut } from "lucide-react";
import { useState } from "react";
import { useSession } from "@/modules/auth/SessionProvider";

export default function Sidebar({ problems }: { problems: boolean }) {
  const { user, logout } = useSession();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function leave() {
    setBusy(true);
    try {
      await logout();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  return (
    <aside className="flex items-center gap-3 border-line bg-[#101010] px-4 py-3 max-lg:border-b lg:sticky lg:top-0 lg:h-dvh lg:w-56 lg:flex-col lg:items-stretch lg:border-r lg:py-8">
      <img src="/wordmark.svg" alt="Loop" className="w-18 lg:mb-8 lg:ml-3 lg:w-26" />
      <nav className="flex flex-1 gap-2 text-sm font-medium lg:flex-col">
        <a href="#home" aria-current={!problems ? "page" : undefined} className="nav-item" title="Home" aria-label="Home">
          <House size={19} /><span className="hidden sm:inline">Home</span>
        </a>
        <a href="#problems" aria-current={problems ? "page" : undefined} className="nav-item" title="Problems" aria-label="Problems">
          <ListChecks size={19} /><span className="hidden sm:inline">Problems</span>
        </a>
      </nav>
      <button popoverTarget="profile" aria-label="Open profile" className="flex items-center gap-3 text-left lg:border-t lg:border-line lg:px-2 lg:pt-5">
        {user.avatarUrl && !avatarFailed ? <img onError={() => setAvatarFailed(true)} src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full" /> :
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tint font-semibold text-highlight">{user.name[0]}</span>}
        <span className="hidden min-w-0 flex-1 lg:block">
          <span className="block truncate text-sm font-medium" title={user.name}>{user.name}</span>
          <span className="block truncate text-xs text-muted" title={user.email}>{user.email}</span>
        </span>
        <ChevronUp size={16} className="hidden shrink-0 text-muted lg:block" />
      </button>
      <div id="profile" popover="auto" className="fixed inset-auto top-17 right-4 w-60 rounded-xl border border-line bg-surface p-2 text-ink shadow-xl lg:bottom-24 lg:left-4 lg:top-auto lg:w-48">
        <p className="wrap-anywhere px-2 py-2 text-sm text-muted">{user.email}</p>
        <button className="list-row" disabled={busy} onClick={leave}><LogOut size={16} />
          {busy ? "Signing out…" : failed ? "Retry sign out" : "Sign out"}
        </button>
        {failed && <p role="alert" className="p-2 text-sm text-rose-300">Couldn’t sign out.</p>}
      </div>
    </aside>
  );
}
