import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Form,
  FormControl,
  FormField,
  Input,
} from 'ui'
import { FormItemLayout } from 'ui-patterns/form/FormItemLayout/FormItemLayout'
import { z } from 'zod'

import { useUserUpdateMutation } from '@/data/auth/user-update-mutation'

const schema = z
  .object({
    password: z.string().min(1, 'Enter a new password'),
    confirmation: z.string(),
  })
  .refine(({ password, confirmation }) => password === confirmation, {
    path: ['confirmation'],
    message: 'Passwords do not match',
  })

interface ChangePasswordModalProps {
  projectRef: string
  userId: string
  email: string
  onClose: () => void
}

export function ChangePasswordModal({
  projectRef,
  userId,
  email,
  onClose,
}: ChangePasswordModalProps) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirmation: '' },
  })
  const { isDirty } = form.formState
  const { mutate, isPending } = useUserUpdateMutation({
    gcTime: 0,
    retry: false,
    onSuccess() {
      toast.success('Password changed')
      onClose()
    },
    onError(error) {
      form.setError('password', { message: error.message })
    },
  })

  const handleSubmit = form.handleSubmit(({ password }) => {
    mutate({ projectRef, userId, password })
  })

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isPending) onClose()
      }}
    >
      <DialogContent size="small">
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            Set a new password for {email}. The change takes effect immediately.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="flex flex-col gap-4 p-6" onSubmit={handleSubmit}>
            {(['password', 'confirmation'] as const).map((name) => (
              <FormField
                key={name}
                control={form.control}
                name={name}
                render={({ field }) => (
                  <FormItemLayout
                    label={name === 'password' ? 'New password' : 'Confirm new password'}
                    layout="vertical"
                  >
                    <FormControl>
                      <Input
                        {...field}
                        type="password"
                        autoComplete="new-password"
                        disabled={isPending}
                      />
                    </FormControl>
                  </FormItemLayout>
                )}
              />
            ))}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="default" disabled={isPending} onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" loading={isPending} disabled={!isDirty || isPending}>
                Change password
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
