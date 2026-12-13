import { useCallback, useEffect, useState } from 'react';
import { isValidSolanaAddress } from '@shared/solana';
import { parseShareParams } from './share';

export type Route =
  | { name: 'scan' }
  | { name: 'analyze'; pool: string; amount?: number }
  | { name: 'about' };

export function parsePath(pathname: string, search = ''): Route {
  if (pathname === '/about' || pathname === '/about/') return { name: 'about' };
  const share = parseShareParams(search);
  const match = pathname.match(/^\/p\/([^/?#]+)/);
  if (match) {
    const pool = decodeURIComponent(match[1]);
    if (isValidSolanaAddress(pool)) {
      return {
        name: 'analyze',
        pool,
        amount: share?.pool === pool && share.amount !== null ? share.amount : undefined,
      };
    }
  }
  if (share) return { name: 'analyze', pool: share.pool, amount: share.amount ?? undefined };
  return { name: 'scan' };
}

export function pathFor(route: Route): string {
  if (route.name === 'about') return '/about';
  if (route.name === 'analyze') return `/p/${route.pool}`;
  return '/';
}

export function useRouter() {
  const [route, setRoute] = useState<Route>(() =>
    parsePath(window.location.pathname, window.location.search),
  );

  useEffect(() => {
    const onPop = () => setRoute(parsePath(window.location.pathname, window.location.search));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((next: Route, options?: { hash?: string }) => {
    window.history.pushState({}, '', pathFor(next));
    setRoute(next);
    if (options?.hash) {
      requestAnimationFrame(() => {
        document.getElementById(options.hash!)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  return { route, navigate };
}
