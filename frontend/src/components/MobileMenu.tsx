import { Dialog, DialogContent, DialogDescription, DialogTitle } from './ui/Dialog';
import { LayoutDashboard, Rss, Bell, Settings as SettingsIcon, Search, X } from 'lucide-react';
import { clsx } from 'clsx';

type View = 'dashboard' | 'feeds' | 'insights' | 'changes' | 'settings';

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  currentView: View;
  onViewChange: (view: View) => void;
}

export default function MobileMenu({ open, onClose, currentView, onViewChange }: MobileMenuProps) {
  const handleViewChange = (view: View) => {
    onViewChange(view);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <DialogTitle>Navigation</DialogTitle>
            <button
              onClick={onClose}
              className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <DialogDescription className="sr-only">Choose a management view.</DialogDescription>

          <nav className="space-y-2">
            <button
              onClick={() => handleViewChange('dashboard')}
              aria-current={currentView === 'dashboard' ? 'page' : undefined}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                currentView === 'dashboard'
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <LayoutDashboard className="h-5 w-5" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => handleViewChange('feeds')}
              aria-current={currentView === 'feeds' ? 'page' : undefined}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                currentView === 'feeds'
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <Rss className="h-5 w-5" />
              <span>Feeds</span>
            </button>

            <button
              onClick={() => handleViewChange('insights')}
              aria-current={currentView === 'insights' ? 'page' : undefined}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                currentView === 'insights'
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <Search className="h-5 w-5" />
              <span>Insights</span>
            </button>

            <button
              onClick={() => handleViewChange('changes')}
              aria-current={currentView === 'changes' ? 'page' : undefined}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                currentView === 'changes'
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <Bell className="h-5 w-5" />
              <span>Changes</span>
            </button>

            <button
              onClick={() => handleViewChange('settings')}
              aria-current={currentView === 'settings' ? 'page' : undefined}
              className={clsx(
                'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                currentView === 'settings'
                  ? 'bg-primary-50 text-primary-700 font-medium'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <SettingsIcon className="h-5 w-5" />
              <span>Settings</span>
            </button>
          </nav>
        </div>
      </DialogContent>
    </Dialog>
  );
}
