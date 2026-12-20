import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { FieldError } from '@/components/FieldError'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const schema = z.object({
  code: z
    .string()
    .transform((s) => s.replace(/\s/g, ''))
    .pipe(z.string().regex(/^\d{6}$/, 'Ingresa los 6 dígitos del código.')),
})

interface Props {
  submitLabel: string
  /** Returns an error message to show, or null on success. */
  onSubmit: (code: string) => Promise<string | null>
  disabled?: boolean
  /** Red submit button, for a code that confirms an irreversible action. */
  destructive?: boolean
}

export function TotpCodeForm({ submitLabel, onSubmit, disabled, destructive }: Props) {
  const id = useId()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { code: '' },
  })

  const submit = handleSubmit(async ({ code }) => {
    setServerError(null)
    const message = await onSubmit(code)
    if (message) {
      setServerError(message)
      reset({ code: '' })
    }
  })

  const fieldError = errors.code?.message
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-code`}>Código de 6 dígitos</Label>
        <Input
          id={`${id}-code`}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          autoFocus
          className="text-center text-2xl tracking-[0.4em] tabular-nums"
          aria-invalid={Boolean(fieldError || serverError)}
          aria-describedby={fieldError ? `${id}-err` : undefined}
          {...register('code')}
        />
        <FieldError id={`${id}-err`} message={fieldError} />
      </div>
      {serverError && (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {serverError}
        </p>
      )}
      <Button
        type="submit"
        size="lg"
        variant={destructive ? 'destructive' : 'default'}
        disabled={disabled || isSubmitting}
      >
        {isSubmitting && <LoaderCircle className="animate-spin" aria-hidden />}
        {submitLabel}
      </Button>
    </form>
  )
}
