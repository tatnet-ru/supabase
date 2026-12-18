import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { describe, expect, test, vi } from 'vitest'

import { SmtpForm } from './SmtpForm'
import type { components } from '@/data/api'
import { customRender } from '@/tests/lib/custom-render'
import { addAPIMock } from '@/tests/lib/msw'

type AuthConfigResponse = components['schemas']['GoTrueConfigResponse']

vi.mock('@/lib/constants', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/constants')>()
  return { ...actual, IS_PLATFORM: true }
})

vi.mock('@/hooks/misc/useSelectedProject', () => ({
  useSelectedProjectQuery: () => ({ data: { ref: 'default', inserted_at: null } }),
}))

vi.mock('@/hooks/misc/useCheckPermissionsV2', () => ({
  useAsyncCheckPermissionsV2: () => ({ can: true, isLoading: false, isSuccess: true }),
  FGA_PERMISSIONS: {
    PROJECT: {
      AUTH_CONFIG_READ: 'auth_config_read',
      AUTH_CONFIG_WRITE: 'auth_config_write',
    },
  },
}))

const SMTP_CONFIGURED_CONFIG = {
  SMTP_ADMIN_EMAIL: 'admin@example.com',
  SMTP_SENDER_NAME: 'Example',
  SMTP_USER: 'smtp-user',
  SMTP_HOST: 'smtp.example.com',
  SMTP_PASS: 'stored-password-marker',
  SMTP_PORT: '587',
  SMTP_MAX_FREQUENCY: 60,
}

function mockAuthConfig(
  overrides: Partial<AuthConfigResponse> & {
    TATNET_SMTP_PLAN?: string
    TATNET_SMTP_CONNECTED?: boolean
    TATNET_SMTP_PENDING?: boolean
    TATNET_SMTP_VERIFICATION?: { email: string; expires_at: number }
    TATNET_SMTP_RETRY_AT?: number
    SMTP_EGRESS_STATUS?: string
    SMTP_EGRESS_DETAIL?: string
  }
) {
  addAPIMock({
    method: 'get',
    path: '/platform/auth/:ref/config',
    response: () => HttpResponse.json<AuthConfigResponse>({ ...overrides } as AuthConfigResponse),
  })
}

describe('SmtpForm', () => {
  test.each([
    ['blocked', 'Outbound access to this mail server is closed'],
    ['unknown', 'Could not check outbound access to this mail server'],
  ])('shows the %s egress result without confusing unknown with blocked', async (status, title) => {
    mockAuthConfig({
      ...SMTP_CONFIGURED_CONFIG,
      SMTP_EGRESS_STATUS: status,
      SMTP_EGRESS_DETAIL: 'Region connectivity check result',
    })
    customRender(<SmtpForm />)
    expect(await screen.findByText(title)).toBeInTheDocument()
    expect(screen.getByText('Region connectivity check result')).toBeInTheDocument()
  })

  test('does not warn when the region can reach the SMTP server', async () => {
    mockAuthConfig({
      ...SMTP_CONFIGURED_CONFIG,
      SMTP_EGRESS_STATUS: 'open',
      SMTP_EGRESS_DETAIL: 'SMTP server is reachable',
    })
    customRender(<SmtpForm />)
    await screen.findByText('Stored password is hidden. Enter a new password to replace it.')
    expect(screen.queryByText('SMTP server is reachable')).not.toBeInTheDocument()
  })

  test('shows a hidden-password placeholder when a password is already saved', async () => {
    mockAuthConfig(SMTP_CONFIGURED_CONFIG)

    customRender(<SmtpForm />)

    expect(
      await screen.findByText('Stored password is hidden. Enter a new password to replace it.')
    ).toBeInTheDocument()
    expect(screen.getByPlaceholderText('••••••••••••••••')).toBeInTheDocument()
  })

  test('does not show the hidden-password copy or placeholder for a fresh, never-configured setup', async () => {
    mockAuthConfig({})

    customRender(<SmtpForm />)

    await userEvent.click(await screen.findByLabelText('Toggle SMTP'))

    expect(await screen.findByText('Password for your SMTP server.')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('••••••••••••••••')).not.toBeInTheDocument()
    expect(
      screen.queryByText('Stored password is hidden. Enter a new password to replace it.')
    ).not.toBeInTheDocument()
  })
})

describe('TatNet SMTP', () => {
  function setup(plan: 'free' | 'pro') {
    const calls: unknown[] = []
    const config = {
      TATNET_SMTP_PLAN: plan,
      TATNET_SMTP_CONNECTED: false,
      TATNET_SMTP_PENDING: false,
      TATNET_SMTP_RECIPIENTS: [] as string[],
    }
    const result = () =>
      HttpResponse.json<AuthConfigResponse>({ ...config } as unknown as AuthConfigResponse)
    addAPIMock({ method: 'get', path: '/platform/auth/:ref/config', response: result })
    addAPIMock({
      method: 'patch',
      path: '/platform/auth/:ref/config',
      response: async ({ request }) => {
        const data = await request.json()
        calls.push(data)
        if (calls.length === 1) config.TATNET_SMTP_CONNECTED = true
        if (calls.length === 3) config.TATNET_SMTP_RECIPIENTS = ['user@example.org']
        if (calls.length === 4) config.TATNET_SMTP_RECIPIENTS = []
        return result()
      },
    })
    customRender(<SmtpForm />)
    return calls
  }
  test('Free hides custom SMTP and verifies an address by code', async () => {
    const calls = setup('free')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Connect TatNet SMTP' }))
    expect(screen.queryByLabelText('Toggle SMTP')).toBeNull()
    await user.click(await screen.findByLabelText('Recipient email'))
    await user.paste('user@example.org')
    await user.click(screen.getByRole('button', { name: 'Send code' }))
    await user.click(await screen.findByLabelText('Verification code'))
    await user.paste('123456')
    await user.click(screen.getByRole('button', { name: 'Verify email' }))
    await user.click(await screen.findByRole('button', { name: 'Remove user@example.org' }))
    await vi.waitFor(() =>
      expect(calls).toEqual([
        { TATNET_SMTP: { action: 'connect', plan: 'free' } },
        { TATNET_SMTP: { action: 'send', plan: 'free', email: 'user@example.org' } },
        {
          TATNET_SMTP: {
            action: 'verify',
            plan: 'free',
            email: 'user@example.org',
            code: '123456',
          },
        },
        { TATNET_SMTP: { action: 'remove', plan: 'free', email: 'user@example.org' } },
      ])
    )
  })
  test('Free restores a pending address after remount without sending another code', async () => {
    const now = Math.floor(Date.now() / 1000)
    const pending = {
      TATNET_SMTP_PLAN: 'free',
      TATNET_SMTP_CONNECTED: true,
      TATNET_SMTP_PENDING: false,
      TATNET_SMTP_VERIFICATION: { email: 'resume@example.org', expires_at: now + 600 },
      TATNET_SMTP_RETRY_AT: now + 60,
    }
    mockAuthConfig(pending)
    const view = customRender(<SmtpForm />)
    await userEvent.click(await screen.findByLabelText('Verification code'))
    await userEvent.paste('123456')
    view.unmount()
    customRender(<SmtpForm />)
    expect(await screen.findByLabelText('Verification code')).toHaveValue('')
    expect(screen.getByText(/resume@example.org/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Resend code' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Change address' }))
    expect(await screen.findByLabelText('Recipient email')).toHaveValue('resume@example.org')
    expect(screen.getByRole('button', { name: 'Send code' })).toBeDisabled()
  })
  test('Free can resend to the restored address after the cooldown', async () => {
    const email = 'resume@example.org'
    const config = {
      TATNET_SMTP_PLAN: 'free',
      TATNET_SMTP_CONNECTED: true,
      TATNET_SMTP_PENDING: false,
      TATNET_SMTP_VERIFICATION: { email, expires_at: Math.floor(Date.now() / 1000) + 400 },
    }
    mockAuthConfig(config)
    const calls: unknown[] = []
    addAPIMock({
      method: 'patch',
      path: '/platform/auth/:ref/config',
      response: async ({ request }) => {
        calls.push(await request.json())
        return HttpResponse.json<AuthConfigResponse>(config as unknown as AuthConfigResponse)
      },
    })
    customRender(<SmtpForm />)
    await userEvent.click(await screen.findByRole('button', { name: 'Resend code' }))
    await vi.waitFor(() =>
      expect(calls).toEqual([{ TATNET_SMTP: { action: 'send', plan: 'free', email } }])
    )
  })
  test('Free restores the email field after expiry', async () => {
    const expired = {
      TATNET_SMTP_PLAN: 'free',
      TATNET_SMTP_CONNECTED: true,
      TATNET_SMTP_PENDING: false,
      TATNET_SMTP_VERIFICATION: { email: 'expired@example.org', expires_at: 1 },
    }
    mockAuthConfig(expired)
    customRender(<SmtpForm />)
    expect(await screen.findByLabelText('Recipient email')).toHaveValue('expired@example.org')
    expect(screen.queryByLabelText('Verification code')).toBeNull()
    expect(screen.getByRole('button', { name: 'Send code' })).toBeEnabled()
  })
  test('Pro offers a priced one-click action alongside custom SMTP', async () => {
    const calls = setup('pro')
    await userEvent.click(
      await screen.findByRole('button', { name: 'Connect TatNet SMTP for ₽0.20 per recipient' })
    )
    expect(await screen.findByText('Connected')).toBeInTheDocument()
    expect(screen.getByLabelText('Toggle SMTP')).toBeInTheDocument()
    expect(screen.queryByLabelText('Recipient email')).toBeNull()
    expect(calls).toEqual([{ TATNET_SMTP: { action: 'connect', plan: 'pro' } }])
  })
})
