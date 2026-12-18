import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Button, Card, CardContent, Input } from 'ui'
import * as z from 'zod'

import {
  useAuthConfigUpdateMutation,
  type AuthConfigUpdateVariables,
} from '@/data/auth/auth-config-update-mutation'

const verificationSchema = z.object({ email: z.string(), expires_at: z.number() })
type Verification = z.infer<typeof verificationSchema>

export const tatNetSchema = z.object({
  TATNET_SMTP_PLAN: z.enum(['pending', 'free', 'pro']),
  TATNET_SMTP_CONNECTED: z.boolean(),
  TATNET_SMTP_PENDING: z.boolean(),
  TATNET_SMTP_VERIFICATION: verificationSchema.optional(),
  TATNET_SMTP_RETRY_AT: z.number().optional(),
  TATNET_SMTP_RECIPIENTS: z.array(z.string()).optional(),
})

type Action = NonNullable<AuthConfigUpdateVariables['config']['TATNET_SMTP']>
interface Props {
  config: z.infer<typeof tatNetSchema>
  projectRef: string
  refreshConfig: () => void
  hasCustomSender: boolean
  disabled: boolean
}

export function TatNetSmtp({
  config,
  projectRef,
  hasCustomSender,
  disabled,
  refreshConfig,
}: Props) {
  const plan = config.TATNET_SMTP_PLAN
  const isFree = plan === 'free'
  const isConnected = config.TATNET_SMTP_CONNECTED
  const { mutate, isPending } = useAuthConfigUpdateMutation()
  // Older Control releases return no verification metadata after sending.
  const [legacy, setLegacy] = useState<Verification>()
  const verification = config.TATNET_SMTP_VERIFICATION ?? legacy
  const isDisabled = disabled || isPending
  if (plan === 'pending')
    return (
      <p role="status">Waiting for the project plan. Refresh this page before connecting SMTP.</p>
    )
  const submit = (action: Action['action'], email?: string, code?: string) => {
    mutate(
      { projectRef, config: { TATNET_SMTP: { action, plan, email, code } } },
      {
        onError: () => {
          // Failed requests can consume an attempt or start a cooldown.
          if (action === 'send' || action === 'verify') refreshConfig()
        },
        onSuccess: (data) => {
          if (action === 'send' && email) {
            const current = tatNetSchema.safeParse(data).data
            setLegacy(
              current?.TATNET_SMTP_VERIFICATION
                ? undefined
                : { email, expires_at: Math.floor(Date.now() / 1000) + 600 }
            )
            toast.success('Verification code sent')
            return
          }
          if (action !== 'remove') {
            setLegacy(undefined)
          }
          const messages = {
            connect: 'TatNet SMTP connected',
            disconnect: 'TatNet SMTP disconnected',
            verify: 'Email address verified',
            remove: 'Email address removed',
            send: 'Verification code sent',
          }
          toast.success(messages[action])
        },
      }
    )
  }
  return (
    <Card>
      <CardContent className="space-y-4 py-6">
        <div className="flex items-center justify-between gap-4">
          <h3 className="text-sm font-medium">TatNet SMTP</h3>
          {isConnected && <span className="text-sm text-foreground-light">Connected</span>}
        </div>
        <p className="text-sm text-foreground-light">
          {isFree
            ? 'Free includes two Auth emails per hour per project. Only addresses verified here can receive them. Emails include TatNet branding. Custom SMTP requires Pro.'
            : 'Send Auth emails to any address for ₽0.20 per recipient. Charges come from your TatNet account balance.'}
        </p>
        {hasCustomSender && (
          <p className="text-sm text-foreground-light">
            Connecting TatNet SMTP replaces your current SMTP server.
          </p>
        )}
        {config.TATNET_SMTP_PENDING && (
          <p role="status">Auth is updating its SMTP settings. Refresh to check the status.</p>
        )}
        {isConnected ? (
          <Button variant="default" disabled={isDisabled} onClick={() => submit('disconnect')}>
            Disconnect TatNet SMTP
          </Button>
        ) : (
          <Button
            variant="primary"
            disabled={isDisabled}
            loading={isPending}
            onClick={() => submit('connect')}
          >
            {isFree ? 'Connect TatNet SMTP' : 'Connect TatNet SMTP for ₽0.20 per recipient'}
          </Button>
        )}
        {isConnected && isFree && (
          <>
            <h4 className="text-sm font-medium">Verified recipients</h4>
            {config.TATNET_SMTP_RECIPIENTS?.map((email) => (
              <div key={email} className="flex items-center justify-between gap-3">
                <span className="break-all text-sm">{email}</span>
                <Button
                  variant="default"
                  aria-label={`Remove ${email}`}
                  disabled={isDisabled}
                  onClick={() => submit('remove', email)}
                >
                  Remove
                </Button>
              </div>
            ))}
            <RecipientForm
              key={JSON.stringify([projectRef, verification?.email, verification?.expires_at])}
              verification={verification}
              retryAt={config.TATNET_SMTP_RETRY_AT}
              disabled={isDisabled}
              submit={submit}
            />
          </>
        )}
      </CardContent>
    </Card>
  )
}

function RecipientForm({
  verification,
  retryAt = 0,
  disabled,
  submit,
}: {
  verification?: Verification
  retryAt?: number
  disabled: boolean
  submit: (action: 'send' | 'verify', email: string, code?: string) => void
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000))
  const expiresAt = verification?.expires_at ?? 0
  const isExpired = !!verification && now >= expiresAt
  const challenge = !isEditing && !isExpired ? verification?.email : undefined
  const cooldown = Math.max(0, retryAt - now)
  const { register, handleSubmit, reset } = useForm<{ email: string; code: string }>({
    defaultValues: { email: verification?.email ?? '', code: '' },
    shouldUnregister: true,
  })
  useEffect(() => {
    const next = cooldown > 0 ? now + 1 : expiresAt
    if (next <= now) return
    const timer = window.setTimeout(
      () => setNow(Math.floor(Date.now() / 1000)),
      Math.max(1, next * 1000 - Date.now())
    )
    return () => window.clearTimeout(timer)
  }, [cooldown, expiresAt, now])
  return (
    <>
      {isExpired && <p role="status">Your code expired. Request a new code.</p>}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={handleSubmit(({ email, code }) => {
          if (disabled) return
          if (challenge) submit('verify', challenge, code)
          else if (!cooldown) submit('send', email.trim())
        })}
      >
        {challenge ? (
          <label className="space-y-2 text-sm">
            Enter the 6-digit code sent to {challenge}. It expires at{' '}
            {new Date(expiresAt * 1000).toLocaleTimeString()}.
            <Input
              {...register('code')}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              aria-label="Verification code"
            />
          </label>
        ) : (
          <label className="space-y-2 text-sm">
            Recipient email
            <Input
              {...register('email')}
              type="email"
              required
              maxLength={254}
              aria-label="Recipient email"
            />
          </label>
        )}
        <Button type="submit" variant="default" disabled={disabled || (!challenge && cooldown > 0)}>
          {challenge ? 'Verify email' : 'Send code'}
        </Button>
        {challenge && (
          <Button
            type="button"
            variant="default"
            disabled={disabled || cooldown > 0}
            onClick={() => submit('send', challenge)}
          >
            Resend code
          </Button>
        )}
        {challenge && (
          <Button
            type="button"
            variant="default"
            disabled={disabled}
            onClick={() => {
              setIsEditing(true)
              reset()
            }}
          >
            Change address
          </Button>
        )}
      </form>
      {cooldown > 0 && (
        <p className="text-sm text-foreground-light">
          {`You can request another code in ${cooldown} ${cooldown === 1 ? 'second' : 'seconds'}.`}
        </p>
      )}
    </>
  )
}
