import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { XIcon } from '@/components/Icons';

const PRESETS = [100, 500, 1000, 5000];

export function AmountModal({
  open,
  pairName,
  initialAmount,
  confirmLabel = 'Start analysis',
  onConfirm,
  onClose,
}: {
  open: boolean;
  pairName: string;
  initialAmount?: number;
  confirmLabel?: string;
  onConfirm: (amountUsd: number) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(initialAmount && initialAmount > 0 ? String(initialAmount) : '');
    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [open, initialAmount]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const parsed = Number(draft);
  const valid = Number.isFinite(parsed) && parsed > 0 && parsed <= 10_000_000;

  function submit() {
    if (!valid) return;
    onConfirm(Math.round(parsed));
  }

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Choose a sale amount for ${pairName}`}
        >
          <button
            type="button"
            aria-label="Close amount selector"
            onClick={onClose}
            className="absolute inset-0 cursor-default bg-ink-950/70 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="glass relative w-full max-w-sm rounded-card border border-white/10 p-5 shadow-glass"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close amount selector"
              className="focus-ring absolute right-3 top-3 rounded p-1 text-haze-500 hover:text-haze-200"
            >
              <XIcon width={14} height={14} />
            </button>

            <h2 className="text-[16px] font-semibold text-haze-100">Adjust sale amount</h2>
            <p className="mt-1 text-[11.5px] text-haze-500">
              Choose a sale amount for <span className="text-haze-300">{pairName}</span>. The estimate
              updates right away. Nothing is traded.
            </p>

            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {PRESETS.map((preset) => {
                const active = parsed === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraft(String(preset))}
                    aria-pressed={active}
                    className={`focus-ring rounded-lg border px-1 py-2 text-[11px] font-medium transition ${
                      active
                        ? 'border-signal/40 bg-signal/10 text-signal'
                        : 'border-white/10 bg-white/[0.025] text-haze-400 hover:border-white/20 hover:text-haze-200'
                    }`}
                  >
                    ${preset.toLocaleString('en-US')}
                  </button>
                );
              })}
            </div>

            <form
              className="mt-3"
              onSubmit={(event) => {
                event.preventDefault();
                submit();
              }}
            >
              <label className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-950/60 px-3 py-2.5 focus-within:border-signal/40">
                <span className="text-[12px] text-haze-500">Sale amount</span>
                <span className="ml-auto flex items-center gap-1 font-medium text-haze-100">
                  <span className="text-haze-500">$</span>
                  <input
                    ref={inputRef}
                    type="number"
                    min={1}
                    max={10_000_000}
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    placeholder=" custom amount"
                    aria-label="Custom sale amount in US dollars"
                    className="w-28 bg-transparent text-right text-[15px] tabular outline-none placeholder:text-haze-600"
                  />
                </span>
              </label>
              <button
                type="submit"
                disabled={!valid}
                className="btn-primary mt-3 w-full py-2.5 text-[12.5px] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {confirmLabel}
              </button>
            </form>

            <p className="mt-2.5 text-center text-[10px] text-haze-600">
              You can change the amount anytime with the slider on the analysis screen.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
