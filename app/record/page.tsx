import RecordView from "../../components/record/record-view";
import Settings from "../../components/settings";
import Sidebar from "../../components/sidebar";

export default function RecordPage() {
  return (
    <main className="flex h-dvh overflow-hidden">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <h1 className="sr-only text-right">Duhlupa</h1>
        <RecordView />
        <Settings />
      </div>
    </main>
  );
}
