import { useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';

const levelClasses: Record<string, string> = {
  info: 'bg-slate-800/90 text-slate-100 border-slate-500/60',
  success: 'bg-emerald-600/90 text-emerald-50 border-emerald-400/60',
  error: 'bg-red-600/90 text-red-50 border-red-400/60'
};

const Notifications = () => {
  const notifications = useGameStore((state) => state.notifications);
  const clear = useGameStore((state) => state.actions.clearNotifications);

  useEffect(() => {
    if (notifications.length === 0) {
      return;
    }
    const timer = setTimeout(() => clear(), 4000);
    return () => clearTimeout(timer);
  }, [notifications, clear]);

  if (notifications.length === 0) {
    return null;
  }

  return (
    <div className="fixed bottom-6 right-6 flex flex-col gap-2">
      {notifications.map((notification) => {
        const style = levelClasses[notification.level] ?? levelClasses.info;
        return (
          <div key={notification.id} className={'max-w-sm rounded-xl border px-4 py-3 text-sm shadow-xl ' + style}>
            {notification.message}
          </div>
        );
      })}
    </div>
  );
};

export default Notifications;
