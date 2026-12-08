import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { SessionProvider } from '../session'

// Only signed-in users have a Profile page, so pretend the user is signed in
// and let us check that signOut gets called
const { signOut } = vi.hoisted(() => ({ signOut: vi.fn(() => Promise.resolve({ error: null })) }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: { user: { id: 'user-1' } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut,
    },
  },
}))

// Fake API
vi.mock('../services', async (importOriginal) => ({
  ...(await importOriginal()),
  healthService: { get: () => Promise.resolve({ status: 'ok' }) },
  profileService: { get: () => Promise.resolve({ id: 'user-1', username: 'dario', email: 'dario@example.com' }) },
}))

describe("Account Page", () => {
  describe("Navigation and beat progress", () => {
    it.todo("Clicking account page brings us there")
    it.todo("Account page can be exited with 'Create New Beat'")
    it.todo("Entering and exiting account page does not erase any progress in beat making")
  })

  describe("Profile editing", () => {
    it.todo("Default profile photo is present")
    it.todo("Profile name can be edited from account page")
    it.todo("Profile photo can be edited from account page")
    // NOTE: the Profile page has no photo yet, so there is no button to click.
    // Write this test once a profile photo is added to the page.
    it.todo("Profule photo can be removed from account page")
  })

  describe("Account security", () => {
    it.todo("Passsword reset from account page works")

    it("Logout brings user back to login page", async () => {
      render(
        <MemoryRouter initialEntries={['/profile']}>
          <SessionProvider><App /></SessionProvider>
        </MemoryRouter>,
      )

      await userEvent.click(await screen.findByRole('button', { name: /sign out/i }))

      // the user is signed out and lands on the login page
      expect(signOut).toHaveBeenCalled()
      expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
    })
  })
})
