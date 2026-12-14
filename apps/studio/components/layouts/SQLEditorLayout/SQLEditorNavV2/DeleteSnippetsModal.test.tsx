import { screen } from '@testing-library/react'
import { mockAnimationsApi } from 'jsdom-testing-mocks'
import { expect, test, vi } from 'vitest'

import { DeleteSnippetsModal } from './DeleteSnippetsModal'
import type { Snippet } from '@/data/content/sql-folders-query'
import { customRender } from '@/tests/lib/custom-render'

mockAnimationsApi()

const snippet: Snippet = {
  id: 'one',
  name: 'Test query',
  description: undefined,
  visibility: 'user',
  owner_id: 1,
  project_id: 1,
  favorite: false,
  inserted_at: '2026-08-07T14:19:25.711Z',
  updated_at: '2026-08-07T14:19:25.711Z',
  folder_id: 'private-folder',
  type: 'sql',
}

test('removing the selection closes the dialog without rendering a zero count', async () => {
  const onClose = vi.fn()
  const { rerender } = customRender(
    <DeleteSnippetsModal visible snippets={[snippet]} onClose={onClose} />
  )
  expect(await screen.findByText('Confirm to delete query')).toBeTruthy()
  rerender(<DeleteSnippetsModal visible snippets={[]} onClose={onClose} />)
  expect(screen.queryByText(/Confirm to delete/)).toBeNull()
  expect(screen.queryByRole('button', { name: /Delete/ })).toBeNull()
})
