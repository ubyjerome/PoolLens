import { AnimatePresence, motion } from 'framer-motion';
import { AlertIcon, BellAlertIcon, XIcon } from './Icons';
import { useToastStore } from '@/lib/toast';

export function ToastViewport() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-lg border bg-ink-800/95 px-3 py-2.5 shadow-glass backdrop-blur-md ${
              toast.tone === 'warn' ? 'border-warn/30' : 'border-white/10'
            }`}
            role="status"
          >
            <span className={`mt-0.5 shrink-0 ${toast.tone === 'warn' ? 'text-warn' : 'text-signal'}`}>
              {toast.tone === 'warn' ? <BellAlertIcon width={15} height={15} /> : <AlertIcon width={15} height={15} />}
            </span>
            <p className="flex-1 text-[11.5px] text-haze-200">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label="Dismiss notification"
              className="focus-ring mt-0.5 rounded p-0.5 text-haze-500 hover:text-haze-200"
            >
              <XIcon width={12} height={12} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
