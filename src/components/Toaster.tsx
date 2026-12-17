import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { CircleCheck, CircleAlert, X } from 'lucide-react'

type Toast = {
  id: number
  message: string
  tone: 'ok' | 'error'
  action?: { label: string; run: () => void }
}
type ToastFn = (message: string, opts?: { tone?: 'ok' | 'error'; action?: Toast['action'] }) => void

const ToastContext = createContext<ToastFn>(() => {})

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = (id: number) => setToasts((t) => t.filter((x) => x.id !== id))
  const toast = useCallback<ToastFn>((message, opts = {}) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [
      ...t.slice(-2),
      { id, message, tone: opts.tone ?? 'ok', action: opts.action },
    ])
    setTimeout(() => dismiss(id), 5000)
  }, [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* au-dessus des lapins, du sang et de l'armurerie (z-60 à z-70), sous la transition de l'enfer (z-100) */}
      <div
        className="pointer-events-none fixed top-[42%] right-4 z-[90] flex w-[calc(100%-2rem)] max-w-xs -translate-y-1/2 flex-col items-end gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full animate-toast-in items-center gap-3 card-snow rounded-2xl py-3 pr-2 pl-4 text-sm"
          >
            {t.tone === 'ok' ? (
              <CircleCheck className="size-5 shrink-0 text-christmas-green" strokeWidth={2.4} />
            ) : (
              <CircleAlert className="size-5 shrink-0 text-christmas-red" strokeWidth={2.4} />
            )}
            <span className="flex-1 font-medium">{t.message}</span>
            {t.action && (
              <button
                className="rounded-lg px-2.5 py-1.5 font-semibold text-christmas-red hover:bg-christmas-red/10"
                onClick={() => {
                  t.action!.run()
                  dismiss(t.id)
                }}
              >
                {t.action.label}
              </button>
            )}
            <button
              className="rounded-lg p-1.5 text-ink-soft hover:bg-ink/5"
              onClick={() => dismiss(t.id)}
              aria-label="Fermer"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
