import ScreenView from "../../components/screen/screen-view";
import Settings from "../../components/settings";
import Sidebar from "../../components/sidebar";

export default function ScreenPage() {
  return (
    <main className="flex h-dvh overflow-hidden">
      <Sidebar />
      <div className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
        <h1 className="sr-only text-right">Duhlupa</h1>
        <ScreenView />
        <Settings />
      </div>
    </main>
  );
}
