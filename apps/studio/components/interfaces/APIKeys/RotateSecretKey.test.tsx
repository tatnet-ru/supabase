import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, it } from 'vitest'

import { RotateSecretKey } from './RotateSecretKey'
import { customRender } from '@/tests/lib/custom-render'
import { mswServer } from '@/tests/lib/msw'

it('requires confirmation and resumes the same operation after an interrupted rotation', async () => {
  const url = 'http://localhost:3000/api/v1/projects/default/secret-key-rotation'
  const operation_id = 'a'.repeat(64)
  const requests: unknown[] = []
  mswServer.use(
    http.get(url, () => HttpResponse.json({ operation_id, pending: requests.length > 0 })),
    http.post(url, async ({ request }) => {
      requests.push([request.headers.get('X-Studio-Rotation'), await request.json()])
      return HttpResponse.json({ message: 'Interrupted' }, { status: 503 })
    })
  )
  const user = userEvent.setup()
  customRender(<RotateSecretKey />)
  await user.click(await screen.findByRole('button', { name: 'Rotate secret key' }))
  const dialog = within(await screen.findByRole('dialog'))
  expect(requests).toEqual([])
  fireEvent.change(dialog.getByRole('textbox'), { target: { value: 'rotate' } })
  fireEvent.click(dialog.getByRole('button', { name: 'Rotate secret key' }))
  expect(await screen.findByRole('button', { name: 'Resume rotation' })).toBeVisible()
  expect(requests).toEqual([['confirm', { operation_id }]])
})
