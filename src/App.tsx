import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AppShell } from './components/AppShell';
import { ScanScreen } from './screens/ScanScreen';
import { AnalyzeScreen } from './screens/AnalyzeScreen';
import { AboutScreen } from './screens/AboutScreen';
import { ToastViewport } from './components/ToastViewport';
import { useRouter } from './lib/router';

export default function App() {
  const { route, navigate } = useRouter();
  const reduce = useReducedMotion();
  const key =
    route.name === 'analyze' ? `analyze-${route.pool}-${route.amount ?? ''}` : route.name;

  return (
    <>
      <AppShell route={route} onNavigate={navigate}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.main
            key={key}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {route.name === 'scan' && <ScanScreen onNavigate={navigate} />}
            {route.name === 'analyze' && (
              <AnalyzeScreen
                poolAddress={route.pool}
                initialAmount={route.amount}
                onNavigate={navigate}
              />
            )}
            {route.name === 'about' && <AboutScreen onNavigate={navigate} />}
          </motion.main>
        </AnimatePresence>
      </AppShell>
      <ToastViewport />
    </>
  );
}
