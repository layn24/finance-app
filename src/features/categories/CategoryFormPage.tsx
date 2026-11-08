import { zodResolver } from '@hookform/resolvers/zod'
import { Archive, ArchiveRestore, LoaderCircle, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { z } from 'zod'

import { PageHeader } from '@/app/pages/PageHeader'
import { ColorSwatches } from '@/components/ColorSwatches'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { FieldError } from '@/components/FieldError'
import { ErrorBlock, LoadingBlock } from '@/components/QueryState'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  useCategories,
  useDeleteCategory,
  useSaveCategory,
  type Category,
  type CategoryKind,
} from './api'
import { CATEGORY_ICON_LABELS, CATEGORY_ICONS } from './icons'

const schema = z.object({
  name: z.string().trim().min(1, 'Ingresa un nombre.').max(40, 'Máximo 40 caracteres.'),
  kind: z.enum(['expense', 'income']),
  icon: z.string(),
  color: z.string().nullable(),
})
type Values = z.infer<typeof schema>

const listPath = (kind: CategoryKind) =>
  `/ajustes/categorias?tipo=${kind === 'income' ? 'ingreso' : 'gasto'}`

export function CategoryFormPage() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const categories = useCategories()
  const title = id ? 'Editar categoría' : 'Nueva categoría'
  const defaultKind: CategoryKind = params.get('tipo') === 'ingreso' ? 'income' : 'expense'

  if (id && categories.isPending)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/categorias" />
        <LoadingBlock />
      </>
    )
  if (id && categories.isError)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/categorias" />
        <ErrorBlock onRetry={() => void categories.refetch()} />
      </>
    )
  const category = id ? categories.data?.find((c) => c.id === id) : undefined
  if (id && !category)
    return (
      <>
        <PageHeader narrow title={title} back="/ajustes/categorias" />
        <p className="text-muted-foreground">La categoría no existe.</p>
      </>
    )
  return (
    <CategoryForm key={id ?? 'new'} category={category} defaultKind={defaultKind} title={title} />
  )
}

function CategoryForm({
  category,
  defaultKind,
  title,
}: {
  category?: Category
  defaultKind: CategoryKind
  title: string
}) {
  const navigate = useNavigate()
  const save = useSaveCategory()
  const remove = useDeleteCategory()
  const [serverError, setServerError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: category
      ? {
          name: category.name,
          kind: category.kind,
          icon: category.icon ?? 'ellipsis',
          color: category.color,
        }
      : { name: '', kind: defaultKind, icon: 'shopping-cart', color: '#0F766E' },
  })
  const kind = useWatch({ control, name: 'kind' })
  const back = listPath(category?.kind ?? kind)

  const persist = async (v: Values, archived: boolean) => {
    setServerError(null)
    try {
      await save.mutateAsync({
        id: category?.id,
        input: { name: v.name.trim(), kind: v.kind, icon: v.icon, color: v.color, archived },
      })
      navigate(listPath(v.kind))
    } catch (e) {
      setServerError(
        (e as { code?: string } | null)?.code === '23505'
          ? 'Ya existe una categoría con ese nombre.'
          : 'No se pudo guardar. Revisa tu conexión.',
      )
    }
  }

  return (
    <>
      <PageHeader narrow title={title} back={back} />
      <form
        onSubmit={handleSubmit((v) => persist(v, category?.archived ?? false))}
        noValidate
        className="mx-auto flex w-full max-w-2xl flex-col gap-4"
      >
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cat-name">Nombre</Label>
              <Input
                id="cat-name"
                autoComplete="off"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'cat-name-err' : undefined}
                {...register('name')}
              />
              <FieldError id="cat-name-err" message={errors.name?.message} />
            </div>

            {!category && (
              <div className="flex flex-col gap-2">
                <p id="cat-kind-label" className="text-sm font-medium">
                  Tipo
                </p>
                <Controller
                  control={control}
                  name="kind"
                  render={({ field }) => (
                    <div
                      role="radiogroup"
                      aria-labelledby="cat-kind-label"
                      className="grid grid-cols-2 gap-2"
                    >
                      {(
                        [
                          ['expense', 'Gasto'],
                          ['income', 'Ingreso'],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={field.value === value}
                          onClick={() => field.onChange(value)}
                          className={cn(
                            'min-h-11 rounded-xl border text-sm font-medium',
                            field.value === value
                              ? 'border-primary bg-accent text-accent-foreground'
                              : 'bg-card text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <p id="cat-icon-label" className="text-sm font-medium">
                Icono
              </p>
              <Controller
                control={control}
                name="icon"
                render={({ field }) => (
                  <div
                    role="radiogroup"
                    aria-labelledby="cat-icon-label"
                    className="grid grid-cols-6 gap-1 sm:grid-cols-8"
                  >
                    {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={field.value === key}
                        aria-label={`Icono: ${CATEGORY_ICON_LABELS[key] ?? key}`}
                        onClick={() => field.onChange(key)}
                        className={cn(
                          'flex size-11 items-center justify-center rounded-xl border',
                          field.value === key
                            ? 'border-primary bg-accent text-accent-foreground'
                            : 'border-transparent text-muted-foreground hover:bg-secondary',
                        )}
                      >
                        <Icon className="size-5" aria-hidden />
                      </button>
                    ))}
                  </div>
                )}
              />
            </div>

            <div className="flex flex-col gap-2">
              <p id="cat-color-label" className="text-sm font-medium">
                Color
              </p>
              <Controller
                control={control}
                name="color"
                render={({ field }) => (
                  <ColorSwatches
                    value={field.value}
                    onChange={field.onChange}
                    labelledBy="cat-color-label"
                  />
                )}
              />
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

        {category && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={handleSubmit((v) => persist(v, !category.archived))}
            >
              {category.archived ? (
                <>
                  <ArchiveRestore aria-hidden /> Restaurar
                </>
              ) : (
                <>
                  <Archive aria-hidden /> Archivar
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="text-destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden /> Eliminar
            </Button>
          </div>
        )}
      </form>

      {category && (
        <ConfirmDialog
          open={confirmDelete}
          title="¿Eliminar esta categoría?"
          description="Sus movimientos quedarán sin categoría y se borrarán sus presupuestos. Si solo quieres ocultarla, archívala."
          confirmLabel="Eliminar"
          destructive
          pending={remove.isPending}
          onCancel={() => setConfirmDelete(false)}
          onConfirm={async () => {
            setServerError(null)
            try {
              await remove.mutateAsync(category.id)
              navigate(back)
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
