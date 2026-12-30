import '../css/app.css';
import type { ComponentType } from 'react';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

const appName = import.meta.env.VITE_APP_NAME || 'Badar Expo ERP';

createInertiaApp({
    title: (title) => (title ? `${title} · ${appName}` : appName),
    resolve: async (name) => {
        const mod = (await resolvePageComponent(
            `./Pages/${name}.tsx`,
            import.meta.glob<{ default: ComponentType }>('./Pages/**/*.tsx'),
        )) as { default: ComponentType };
        return mod.default;
    },
    setup({ el, App, props }) {
        if (!el) return;
        const root = createRoot(el);
        root.render(
            <TooltipProvider delayDuration={200}>
                <App {...props} />
                <Toaster
                    position="top-right"
                    richColors
                    closeButton
                    toastOptions={{
                        className: 'text-xs',
                    }}
                />
            </TooltipProvider>,
        );
    },
    progress: {
        color: '#2563eb',
        showSpinner: false,
    },
});
