import { StrictMode, Suspense, lazy, useEffect, useState } from "react";

import { createRoot } from "react-dom/client";

import App from "./App.tsx";
import { ThemeProvider } from "./components/ThemeProvider.tsx";
import "./index.css";
import { getToastsSnapshot, subscribeToasts } from "./lib/toastBridge";

const LazyToaster = lazy(() =>
  import("./components/ui/toaster").then((m) => ({ default: m.Toaster }))
);

// eslint-disable-next-line react-refresh/only-export-components
function DeferredToaster() {
  const [mounted, setMounted] = useState(() => getToastsSnapshot().length > 0);

  useEffect(() => {
    if (mounted) return;
    if (getToastsSnapshot().length > 0) {
      setMounted(true);
      return;
    }
    return subscribeToasts(() => {
      if (getToastsSnapshot().length > 0) {
        setMounted(true);
      }
    });
  }, [mounted]);

  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <LazyToaster />
    </Suspense>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <div className="font-sans antialiased">
        <App />
        <DeferredToaster />
      </div>
    </ThemeProvider>
  </StrictMode>
);
