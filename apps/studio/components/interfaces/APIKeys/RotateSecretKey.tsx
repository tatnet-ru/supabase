import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from 'ui'

import { TextConfirmModal } from '@/components/ui/TextConfirmModalWrapper'
import { rotateSecret, rotationOptions } from '@/data/api-keys/secret-rotation'

export function RotateSecretKey() {
  const { data, refetch } = useQuery(rotationOptions)
  const [operation, setOperation] = useState<string>()
  const { mutate, isPending, isSuccess } = useMutation({
    mutationFn: rotateSecret,
    retry: false,
    onSuccess: () => {
      // Discard revealed keys and other state from the previous Studio process.
      window.location.reload()
    },
    onError: () => {
      setOperation(undefined)
      toast.error('Rotation could not be confirmed. Check the key status before trying again.')
      void refetch()
    },
  })

  if (!data) return null
  const label = data.pending ? 'Resume rotation' : 'Rotate secret key'
  return (
    <>
      <Button
        variant="default"
        disabled={isPending || isSuccess}
        onClick={() => setOperation(data.operation_id)}
      >
        {label}
      </Button>
      <TextConfirmModal
        visible={!!operation}
        loading={isPending || isSuccess}
        title={label}
        confirmString="rotate"
        confirmLabel={label}
        confirmPlaceholder="Type rotate to confirm"
        variant="destructive"
        onCancel={() => setOperation(undefined)}
        onConfirm={() => operation && mutate(operation)}
        alert={{
          title: data.pending
            ? 'The old key may already be revoked'
            : 'The old secret key will stop working immediately',
          description:
            'Studio and managed Edge Functions will restart. After Studio reloads, copy the new key and update your external servers and workers. Publishable keys and JWT signing keys stay the same.',
        }}
      />
    </>
  )
}
