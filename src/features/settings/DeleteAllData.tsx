import { Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Button } from '@/components/ui/button'
import { TotpCodeForm } from '@/features/auth/TotpCodeForm'
import { deleteAllMyData } from './wipeData'

type Step = 'idle' | 'confirm' | 'code' | 'done'

/** Double confirmation (dialog + code dialog) and a fresh TOTP before deleting everything. */
export function DeleteAllData() {
  const [step, setStep] = useState<Step>('idle')

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Borra tus cuentas, movimientos, presupuestos, ahorros, préstamos, reglas y bitácora de
        correos. Tu usuario y tu verificación en dos pasos se conservan.
      </p>
      <div>
        <Button variant="outline" className="text-destructive" onClick={() => setStep('confirm')}>
          <Trash2 aria-hidden /> Eliminar todos mis datos
        </Button>
      </div>
      {step === 'done' && (
        <p role="status" className="text-sm">
          Se eliminaron todos tus datos.
        </p>
      )}

      <ConfirmDialog
        open={step === 'confirm'}
        title="¿Eliminar todos tus datos?"
        description="No se puede deshacer. Si quieres conservar una copia, descárgala antes en «Tus datos»."
        confirmLabel="Continuar"
        destructive
        onConfirm={() => setStep('code')}
        // <dialog> also fires `close` when closed from code (moving to the next step): cancel
        // only while this step is still the current one.
        onCancel={() => setStep((s) => (s === 'confirm' ? 'idle' : s))}
      />
      <CodeDialog
        open={step === 'code'}
        onDone={() => setStep('done')}
        onCancel={() => setStep((s) => (s === 'code' ? 'idle' : s))}
      />
    </div>
  )
}

function CodeDialog({
  open,
  onDone,
  onCancel,
}: {
  open: boolean
  onDone: () => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal?.()
    else if (!open && dialog.open) dialog.close?.()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onCancel}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[18px] border bg-card p-5 text-card-foreground shadow-lg backdrop:bg-black/50"
    >
      {open && (
        <div className="flex flex-col gap-4">
          <h2 id={titleId} className="text-lg font-semibold">
            Confirma con tu código
          </h2>
          <p className="text-sm text-muted-foreground">
            Escribe el código de tu app de autenticación para eliminar todos tus datos.
          </p>
          <TotpCodeForm
            submitLabel="Eliminar todo"
            destructive
            onSubmit={async (code) => {
              const error = await deleteAllMyData(code)
              if (!error) onDone()
              return error
            }}
          />
          <Button variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      )}
    </dialog>
  )
}
