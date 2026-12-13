import KanbanView from "../../components/kanban/kanban-view";
import Settings from "../../components/settings";
import Sidebar from "../../components/sidebar";

export default function KanbanPage() {
  return (
    <main className="flex h-dvh overflow-hidden">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <h1 className="sr-only text-right">Duhlupa</h1>
        <KanbanView />
        <Settings />
      </div>
    </main>
  );
}
