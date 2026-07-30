import { Outlet } from 'react-router-dom';
import { useEffect } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';
import useUIStore from '../../store/uiStore';
import { cn } from '../../lib/utils';

export default function AppLayout() {
  const { sidebarCollapsed, setCommandPaletteOpen, toggleSidebarCollapsed } = useUIStore();

  useEffect(() => {
    const onKeyDown = (event) => {
      const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      const isEsc = event.key === 'Escape';
      const isF2 = event.key === 'F2';
      const isCtrlB = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b';

      if (isCmdK) {
        event.preventDefault();
        setCommandPaletteOpen(true);
      }

      if (isCtrlB) {
        event.preventDefault();
        toggleSidebarCollapsed();
      }

      if (isF2) {
        event.preventDefault();
        setCommandPaletteOpen(true);
      }

      if (isEsc) {
        setCommandPaletteOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen, toggleSidebarCollapsed]);

  return (
    <div className={cn('flex h-screen overflow-hidden bg-slate-100 dark:bg-slate-950', sidebarCollapsed && 'compact-mode')}>
      <Sidebar />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header />

        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="max-w-[1600px] mx-auto space-y-4 animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
