import { screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Route } from '@/routes/project/$ref/settings/jwt/index'
import { mockProjectGrantContext } from '@/tests/lib/project-grant-mocks'
import { renderRoute } from '@/tests/lib/route-render'

const mockIsPlatform = vi.hoisted(() => ({ value: true }))

vi.mock('common', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('common')
  return {
    ...actual,
    get IS_PLATFORM() {
      return mockIsPlatform.value
    },
    useIsLoggedIn: () => true,
  }
})

vi.mock('@/components/layouts/JWTKeys/JWTKeysLayout', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}))

vi.mock('@/components/interfaces/JwtSecrets/jwt-secret-keys-table', () => ({
  JWTSecretKeysTable: () => <div>JWTSecretKeysTable</div>,
}))

vi.mock('@/components/interfaces/JwtSecrets/SelfHostedJWTSigningKeys', () => ({
  SelfHostedJWTSigningKeys: () => <div>SelfHostedJWTSigningKeys</div>,
}))

const renderJwtKeys = () =>
  renderRoute(Route, {
    routeId: '/project/$ref/settings/jwt/',
    url: '/project/default/settings/jwt',
  })

describe('/project/$ref/settings/jwt', () => {
  beforeEach(() => {
    mockIsPlatform.value = true
    mockProjectGrantContext({ ref: 'default' })
  })

  it('renders the JWT signing keys table on platform', async () => {
    await renderJwtKeys()

    expect(await screen.findByText('JWTSecretKeysTable')).toBeInTheDocument()
    expect(screen.queryByText('SelfHostedJWTSigningKeys')).not.toBeInTheDocument()
  })

  it('renders only the public verification metadata on self-hosted Studio', async () => {
    mockIsPlatform.value = false
    await renderJwtKeys()

    expect(await screen.findByText('SelfHostedJWTSigningKeys')).toBeInTheDocument()
    expect(screen.queryByText('JWTSecretKeysTable')).not.toBeInTheDocument()
  })
})
