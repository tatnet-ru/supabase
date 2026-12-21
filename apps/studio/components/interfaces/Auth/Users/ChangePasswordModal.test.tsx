import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'

import { ChangePasswordModal } from './ChangePasswordModal'
import { customRender } from '@/tests/lib/custom-render'
import { addAPIMock, type APIErrorBody } from '@/tests/lib/msw'

it('requires matching passwords and sends only the password to the selected user', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  const received = vi.fn()
  addAPIMock({
    method: 'patch',
    path: '/platform/auth/:ref/users/:id',
    response: async ({ request, params }) => {
      received(params, await request.json())
      return HttpResponse.json({ id: 'selected' })
    },
  })
  customRender(
    <ChangePasswordModal
      projectRef="default"
      userId="selected"
      email="user@example.com"
      onClose={onClose}
    />
  )
  const submit = screen.getByRole('button', { name: 'Change password' })
  await user.type(screen.getByLabelText('New password'), ' test password ')
  await user.click(submit)
  await waitFor(() => expect(screen.getByText('Passwords do not match')).toBeVisible())
  expect(received).not.toHaveBeenCalled()
  await user.type(screen.getByLabelText(/Confirm new password/), ' test password ')
  await user.click(submit)
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(received).toHaveBeenCalledExactlyOnceWith(
    { ref: 'default', id: 'selected' },
    { password: ' test password ' }
  )
})

it('keeps the dialog open when Auth rejects the password', async () => {
  const user = userEvent.setup()
  const onClose = vi.fn()
  addAPIMock({
    method: 'patch',
    path: '/platform/auth/:ref/users/:id',
    response: () =>
      HttpResponse.json<APIErrorBody>({ message: 'Password is too short' }, { status: 400 }),
  })
  customRender(
    <ChangePasswordModal
      projectRef="default"
      userId="selected"
      email="user@example.com"
      onClose={onClose}
    />
  )
  await user.type(screen.getByLabelText('New password'), 'short')
  await user.type(screen.getByLabelText('Confirm new password'), 'short')
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByText('Password is too short')).toBeInTheDocument()
  expect(onClose).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledOnce()
})
