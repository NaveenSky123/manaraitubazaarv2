import { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    // Respect dismissal for 24 hours
    const dismissedTime = localStorage.getItem('pwa-dismissed-time');
    if (dismissedTime) {
      const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
      if (Number(dismissedTime) > dayAgo) return;
      localStorage.removeItem('pwa-dismissed-time');
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setIsVisible(false);
      setDeferredPrompt(null);
      toast.success('App installed successfully!');
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    // Always show popup after delay
    const timer = setTimeout(() => {
      setIsVisible(true);
    }, 1500);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      clearTimeout(timer);
    };
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      // Native install - directly installs the app
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      setDeferredPrompt(null);

      if (outcome === 'accepted') {
        setIsInstalled(true);
        setIsVisible(false);
      }
    } else {
      // Either the browser doesn't support the native install prompt, or it's not ready yet.
      toast.info('Install is getting ready. Please wait a moment and tap Install again.');
    }
  };

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem('pwa-dismissed-time', Date.now().toString());
  };

  if (!isVisible || isInstalled) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md mx-4 mb-4 animate-slide-up">
        <div className="relative gradient-banner rounded-2xl p-5 shadow-float overflow-hidden">
          {/* Decorative sparkles */}
          <div className="absolute top-3 right-14 opacity-30 animate-bounce-gentle">
            <Sparkles className="w-6 h-6 text-primary-foreground" />
          </div>

          <button
            onClick={handleDismiss}
            className="absolute top-3 right-3 p-1.5 rounded-full bg-primary-foreground/20 transition-all active:scale-90"
            aria-label="Dismiss"
          >
            <X className="w-4 h-4 text-primary-foreground" />
          </button>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-primary-foreground/20 flex items-center justify-center flex-shrink-0 animate-bounce-gentle">
              <Download className="w-7 h-7 text-primary-foreground" />
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-base text-primary-foreground">
                📲 Install Mana Raitu App
              </h3>
              <p className="text-sm text-primary-foreground/80 mt-1">
                Get faster ordering & offline access!
              </p>
            </div>
          </div>

          <button
            onClick={handleInstall}
            className="mt-4 w-full py-3 rounded-xl bg-primary-foreground text-primary font-bold text-base transition-all active:scale-95 shadow-lg"
          >
            Install Now – Free
          </button>
        </div>
      </div>
    </div>
  );
}
