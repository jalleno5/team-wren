import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
 
// mock useSession so we control what the Login component sees
const mockSignIn = vi.fn()
const mockEnterGuest = vi.fn()
const mockEnterDevMember = vi.fn()
const mockConsumeReturnTo = vi.fn(() => '/library')
 
vi.mock('../session', () => ({
  useSession: vi.fn(() => ({
    mode: 'signedOut',
    guest: false,
    member: false,
    selectedSounds: [],
    soundCategories: {},
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    signIn: mockSignIn,
    enterGuest: mockEnterGuest,
    enterDevMember: mockEnterDevMember,
    consumeReturnTo: mockConsumeReturnTo,
    toggleSound: vi.fn(),
    removeSound: vi.fn(),
    setSoundCategory: vi.fn(),
    prepareParameters: vi.fn(),
    setPendingGuestBeat: vi.fn(),
    setGeneratedBeatId: vi.fn(),
  })),
}))
 
// mock services so no real API calls happen
vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    soundService: { list: vi.fn().mockResolvedValue([]), getPlayback: vi.fn(), uploadRecording: vi.fn(), delete: vi.fn(), setVisibility: vi.fn(), flag: vi.fn(), classify: vi.fn() },
    beatService: { generate: vi.fn(), getOutput: vi.fn(), claim: vi.fn(), getDownloadUrl: vi.fn() },
    profileService: { get: vi.fn().mockResolvedValue({ id: '1', username: 'Test', email: 'test@test.com' }), update: vi.fn(), uploadPhoto: vi.fn() },
  }
})
 
function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <App />
    </MemoryRouter>
  )
}
 
beforeEach(() => {
  vi.clearAllMocks()
  mockConsumeReturnTo.mockReturnValue('/library')
})
 
describe('Login', () => {
  describe('Sign-in', () => {
    it.todo("Clicking login directs a user from the open page upon good credentials")
    it.todo("Clicking login raises a visible error upon bad credentials")
    it.todo("Bad request on login screen returns custom visual")
 
    it('renders the Google sign-in button on the login page', () => {
      renderLogin()
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      expect(googleBtn).toBeDefined()
    })
 
    it('renders the guest login button', () => {
      renderLogin()
      const guestBtn = screen.getByRole('button', { name: /continue as guest/i })
      expect(guestBtn).toBeDefined()
    })
 
    it('clicking Google sign-in calls the signIn function from the session', async () => {
      mockSignIn.mockResolvedValue(undefined)
      renderLogin()
 
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      fireEvent.click(googleBtn)
 
      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledTimes(1)
      })
    })
 
    it('clicking guest login calls enterGuest from the session', () => {
      renderLogin()
 
      const guestBtn = screen.getByRole('button', { name: /continue as guest/i })
      fireEvent.click(guestBtn)
 
      expect(mockEnterGuest).toHaveBeenCalledTimes(1)
    })
 
    it('shows a visible error when sign-in fails', async () => {
      mockSignIn.mockRejectedValue(new Error('OAuth provider error'))
      renderLogin()
 
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      fireEvent.click(googleBtn)
 
      await waitFor(() => {
        const alert = screen.getByRole('alert')
        expect(alert.textContent).toContain('OAuth provider error')
      })
    })
 
    it('error goes away when user tries signing in again after a failure', async () => {
      mockSignIn.mockRejectedValueOnce(new Error('Network error'))
      renderLogin()
 
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      fireEvent.click(googleBtn)
 
      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeDefined()
      })
 
      // second attempt clears the old error
      mockSignIn.mockResolvedValue(undefined)
      fireEvent.click(googleBtn)
 
      await waitFor(() => {
        expect(screen.queryByRole('alert')).toBeNull()
      })
    })
 
    it('sign-in button shows loading state while connecting', async () => {
      // signIn never resolves so we stay in loading state
      mockSignIn.mockReturnValue(new Promise(() => {}))
      renderLogin()
 
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      fireEvent.click(googleBtn)
 
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /connecting/i })).toBeDefined()
      })
    })
 
    it('displays the sign-in heading text', () => {
      renderLogin()
      const heading = screen.getByRole('heading', { name: /sign in/i })
      expect(heading).toBeDefined()
    })
 
    it('shows the guest mode disclaimer text', () => {
      renderLogin()
      expect(screen.getByText(/guests can build with community sounds/i)).toBeDefined()
    })
  })
 
  describe('Password recovery', () => {
    it.todo("\"Forgot Password\" directs to the correct screen")
    it.todo("Invalid email on \"Forgot Password\" screen produces visual error")
    it.todo("Proper email on \"Forgot Password\" screen produces visual feedback")
    it.todo("User can return to login without resetting from \"Forgot Password\" screen")
    it.todo("User can return to login after resetting password")
  })
})
 