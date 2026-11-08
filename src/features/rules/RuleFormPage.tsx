import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useParams } from 'react-router'
import { z } from 'zod'

import { PageHeader } from '@/app/pages/PageHeader'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { useAccounts, type Account } from '@/features/accounts/api'
import { useCategories, type Category } from '@/features/categories/api'
import { useDeleteRule, useRules, useSaveRule, type MerchantRule } from './api'

const schema = z.object({
  pattern: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(80, 'Máximo 80 caracteres.'),
  categoryId: z.string(),
  accountId: z.string(),
  autoConfirm: z.boolean(),
  priority: z.string().regex(/^\d{1,4}$/, 'Un número del 0 al 9999.'),
})
type Values = z.infer<typeof schema>

export function RuleFormPage() {
  const { id } = useParams()
  const rules = useRules()
  const categories = useCategories()
  const accounts = useAccounts()
  const title = id ? 'Editar regla' : 'Nueva regla'

  if (rules.isPending || categories.isPending || accounts.isPending)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/reglas" />
        <LoadingBlock />
      </>
    )
  if (rules.isError || categories.isError || accounts.isError)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/reglas" />
        <ErrorBlock onRetry={() => void rules.refetch()} />
      </>
    )
  const rule = id ? rules.data.find((r) => r.id === id) : undefined
  if (id && !rule)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/reglas" />
        <p className="text-muted-foreground">La regla no existe.</p>
      </>
    )
  return (
    <RuleForm
      key={id ?? 'new'}
      title={title}
      rule={rule}
      categories={categories.data.filter((c) => !c.archived || c.id === rule?.category_id)}
      accounts={accounts.data.filter((a) => !a.archived || a.id === rule?.account_id)}
    />
  )
}

function RuleForm({
  title,
  rule,
  categories,
  accounts,
}: {
  title: string
  rule?: MerchantRule
  categories: Category[]
  accounts: Account[]
}) {
  const navigate = useNavigate()
  const save = useSaveRule()
  const remove = useDeleteRule()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      pattern: rule?.pattern ?? '',
      categoryId: rule?.category_id ?? '',
      accountId: rule?.account_id ?? '',
      autoConfirm: rule?.auto_confirm ?? false,
      priority: String(rule?.priority ?? 100),
    },
  })

  const onSubmit = handleSubmit(async (v) => {
    setServerError(null)
    try {
      await save.mutateAsync({
        id: rule?.id,
        input: {
          pattern: v.pattern.trim(),
          category_id: v.categoryId || null,
          account_id: v.accountId || null,
          auto_confirm: v.autoConfirm,
          priority: Number(v.priority),
        },
      })
      navigate('/ajustes/reglas')
    } catch {
      setServerError('No se pudo guardar. Revisa tu conexión.')
    }
  })

  const expense = categories.filter((c) => c.kind === 'expense')
  const income = categories.filter((c) => c.kind === 'income')
  return (
    <>
      <PageHeader narrow title={title} back="/ajustes/reglas" />
      <form onSubmit={onSubmit} noValidate className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="rule-pattern">Si el comercio contiene</Label>
              <Input
                id="rule-pattern"
                autoComplete="off"
                placeholder="Ej. automercado"
                aria-invalid={Boolean(errors.pattern)}
                aria-describedby="rule-pattern-hint"
                {...register('pattern')}
              />
              <p id="rule-pattern-hint" className="text-sm text-muted-foreground">
                No importan mayúsculas ni tildes: «automercado» reconoce «AUTOMERCADO ESCAZÚ».
              </p>
              <FieldError id="rule-pattern-err" message={errors.pattern?.message} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rule-category">Categoría</Label>
              <Select id="rule-category" {...register('categoryId')}>
                <option value="">Sin categoría</option>
                <optgroup label="Gastos">
                  {expense.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Ingresos">
                  {income.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </Select>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rule-account">Cuenta (opcional)</Label>
              <Select
                id="rule-account"
                aria-describedby="rule-account-hint"
                {...register('accountId')}
              >
                <option value="">La que indiquen los últimos 4 dígitos</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({a.currency})
                  </option>
                ))}
              </Select>
              <p id="rule-account-hint" className="text-sm text-muted-foreground">
                Los últimos 4 dígitos de la tarjeta tienen prioridad sobre esta cuenta.
              </p>
            </div>

            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-primary"
                {...register('autoConfirm')}
              />
              <span className="flex flex-col">
                <span className="font-medium">Confirmar automáticamente</span>
                <span className="text-sm text-muted-foreground">
                  No pasa por «Por revisar» (solo si se identificó la cuenta).
                </span>
              </span>
            </label>

            <div className="flex flex-col gap-2">
              <Label htmlFor="rule-priority">Prioridad</Label>
              <Input
                id="rule-priority"
                inputMode="numeric"
                className="tabular w-32"
                aria-invalid={Boolean(errors.priority)}
                aria-describedby="rule-priority-hint"
                {...register('priority')}
              />
              <p id="rule-priority-hint" className="text-sm text-muted-foreground">
                Si varias reglas coinciden, gana el número menor; si empatan, el texto más largo.
              </p>
              <FieldError id="rule-priority-err" message={errors.priority?.message} />
            </div>
          </CardContent>
        </Card>

        {serverError && (
          <p
            role="alert"
            className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {serverError}
          </p>
        )}
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending && <LoaderCircle className="animate-spin" aria-hidden />}
          Guardar
        </Button>
        {rule && (
          <Button
            type="button"
            variant="outline"
            className="text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden /> Eliminar regla
          </Button>
        )}
      </form>
      {rule && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar esta regla?"
          description="Los movimientos ya importados no cambian."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            try {
              await remove.mutateAsync(rule.id)
              navigate('/ajustes/reglas')
            } catch {
              setConfirmDelete(false)
              setServerError('No se pudo eliminar. Revisa tu conexión.')
            }
          }}
        />
      )}
    </>
  )
}
