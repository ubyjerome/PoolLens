import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { LogoMark } from './Icons';
import type { Route } from '@/lib/router';

interface Props {
  route: Route;
  onNavigate: (route: Route) => void;
  children: ReactNode;
}

const NAV = [
  { key: 'scan', index: '01', label: 'Scan', hint: 'Find a pool' },
  { key: 'about', index: '03', label: 'About', hint: 'Method & data' },
] as const;

function isActive(key: (typeof NAV)[number]['key'], route: Route): boolean {
  if (key === 'about') return route.name === 'about';
  if (key === 'scan') return route.name === 'scan' || route.name === 'analyze';
  return false;
}

export function AppShell({ route, onNavigate, children }: Props) {

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[228px] flex-col border-r border-white/[0.06] bg-ink-950/70 px-4 py-5 backdrop-blur-xl lg:flex">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'scan' })}
          className="focus-ring flex items-center gap-2.5 rounded-lg px-1.5 py-1 text-left"
          aria-label="Pool Lens home"
        >
          <LogoMark className="h-8 w-8" />
          <span>
            <span className="block text-[15px] font-semibold text-haze-100">Pool Lens</span>
          </span>
        </button>

        <nav className="mt-8 flex flex-col gap-1" aria-label="Sections">
          {NAV.map((item) => {
            const active = isActive(item.key, route);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigate({ name: item.key })}
                aria-current={active ? 'page' : undefined}
                className={`focus-ring group flex items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition ${
                  active
                    ? 'bg-white/[0.055] text-haze-100'
                    : 'text-haze-400 hover:bg-white/[0.035] hover:text-haze-200'
                }`}
              >
                <span className="flex-1">
                  <span className="block text-[13px] font-medium">{item.label}</span>
                  <span className="block text-[10px] text-haze-600">{item.hint}</span>
                </span>
                {active && <span className="h-1.5 w-1.5 rounded-full bg-signal" aria-hidden />}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-3">
          <p className="px-1 text-[10px] text-haze-600">
            Educational estimates only. Not financial advice. Data by GeckoTerminal / CoinGecko.
          </p>
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl lg:hidden">
        <div className="flex h-14 items-center justify-between gap-2 px-4">
          <button
            type="button"
            onClick={() => onNavigate({ name: 'scan' })}
            className="focus-ring flex items-center gap-2"
            aria-label="Pool Lens home"
          >
            <LogoMark className="h-7 w-7" />
            <span className="text-[13.5px] font-semibold">Pool Lens</span>
          </button>
          <nav className="flex shrink-0 items-center gap-0.5" aria-label="Sections">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'scan' })}
              className={`focus-ring rounded-lg px-2 py-1.5 text-[11px] font-medium ${
                route.name !== 'about' ? 'bg-white/[0.06] text-haze-100' : 'text-haze-400'
              }`}
            >
              Scan
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'about' })}
              className={`focus-ring rounded-lg px-2 py-1.5 text-[11px] font-medium ${
                route.name === 'about' ? 'bg-white/[0.06] text-haze-100' : 'text-haze-400'
              }`}
            >
              About
            </button>
          </nav>
        </div>
      </header>

      <div className="lg:pl-[228px]">
        <div className="mx-auto w-full max-w-[1540px] px-4 pb-16 pt-5 sm:px-6 lg:px-8 lg:pt-7">
          <motion.div initial={false}>{children}</motion.div>
        </div>
      </div>
    </div>
  );
}

