import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import { PolicyReview } from './PolicyReview'

vi.mock('@/components/ui/CodeEditor/CodeEditor', () => ({ CodeEditor: () => null }))

it.each([
  [true, 'create'],
  [false, 'update'],
] as const)('reviews the correct policy operation (%s)', (isNewPolicy, operation) => {
  render(
    <PolicyReview
      isNewPolicy={isNewPolicy}
      policy={{ statement: 'select 1' }}
      onSelectBack={vi.fn()}
      onSelectSave={vi.fn()}
    />
  )
  expect(screen.getByText(`Review the SQL before you ${operation} your policy.`)).toBeTruthy()
})
