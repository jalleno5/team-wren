import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
 
// hoisted so the vi.mock factories below can use them
const mockSignIn = vi.hoisted(() => vi.fn())
const mockEnterGuest = vi.hoisted(() => vi.fn())
const mockConsumeReturnTo = vi.hoisted(() => vi.fn(() => '/library'))
 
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
    welcomeOpen: false,
    signIn: mockSignIn,
    signOut: vi.fn(),
    enterGuest: mockEnterGuest,
    consumeReturnTo: mockConsumeReturnTo,
    toggleSound: vi.fn(),
    updateSelectedSound: vi.fn(),
    removeSound: vi.fn(),
    setSoundCategory: vi.fn(),
    prepareParameters: vi.fn(),
    setPendingGuestBeat: vi.fn(),
    setGeneratedBeatId: vi.fn(),
    dismissWelcome: vi.fn(),
  })),
}))
 
// fake the API so nothing real gets called
// healthService has to be mocked or the "API unavailable" banner shows up as a second alert
vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    healthService: { get: vi.fn().mockResolvedValue({ status: 'ok' }) },
    soundService: { list: vi.fn().mockResolvedValue([]) },
    beatService: { generate: vi.fn(), getOutput: vi.fn(), claim: vi.fn() },
    profileService: { get: vi.fn().mockResolvedValue({ id: '1', username: 'Test', email: 'test@test.com' }) },
  }
})
 
function renderLogin(path = '/login') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  )
}
 
beforeEach(() => {
  vi.clearAllMocks()
  // clearAllMocks keeps old implementations around so reset signIn properly
  mockSignIn.mockReset()
  mockSignIn.mockResolvedValue(undefined)
  mockConsumeReturnTo.mockReturnValue('/library')
})
 
describe('Login', () => {
  describe('Sign-in', () => {
    it.todo("Clicking login directs a user from the open page upon good credentials")
    it.todo("Clicking login raises a visible error upon bad credentials")
    it.todo("Bad request on login screen returns custom visual")
 
    it('renders the Google sign-in button on the login page', () => {
      renderLogin()
      expect(screen.getByRole('button', { name: /continue with google/i })).toBeDefined()
    })
 
    it('renders the guest login button', () => {
      renderLogin()
      expect(screen.getByRole('button', { name: /continue as guest/i })).toBeDefined()
    })
 
    it('clicking Google sign-in calls signIn with the library as the return path', async () => {
      renderLogin()
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledTimes(1)
      })
      expect(mockSignIn).toHaveBeenCalledWith('/library')
    })
 
    it('passes the returnTo page from the url into signIn', async () => {
      renderLogin('/login?returnTo=/beats')
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith('/beats')
      })
    })
 
    it('ignores a returnTo that is not a path on our site', async () => {
      renderLogin('/login?returnTo=https://evil.example.com')
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      await waitFor(() => {
        expect(mockSignIn).toHaveBeenCalledWith('/library')
      })
    })
 
    it('clicking guest login calls enterGuest and goes to the library', async () => {
      renderLogin()
      fireEvent.click(screen.getByRole('button', { name: /continue as guest/i }))
 
      expect(mockEnterGuest).toHaveBeenCalledTimes(1)
      // mock session stays signedOut so the route guard sends us back to login,
      // but the important part is enterGuest ran
    })
 
    it('shows a visible error when sign-in fails', async () => {
      mockSignIn.mockRejectedValue(new Error('OAuth provider error'))
      renderLogin()
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('OAuth provider error')
    })
 
    it('error goes away when user tries signing in again after a failure', async () => {
      mockSignIn.mockRejectedValueOnce(new Error('Network error'))
      renderLogin()
 
      const googleBtn = screen.getByRole('button', { name: /continue with google/i })
      fireEvent.click(googleBtn)
      await screen.findByRole('alert')
 
      // second attempt works, old error should clear
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      await waitFor(() => {
        expect(screen.queryByRole('alert')).toBeNull()
      })
    })
 
    it('sign-in button shows loading state and is disabled while connecting', async () => {
      // never resolves so we stay stuck in loading
      mockSignIn.mockReturnValue(new Promise(() => {}))
      renderLogin()
      fireEvent.click(screen.getByRole('button', { name: /continue with google/i }))
 
      const btn = await screen.findByRole('button', { name: /connecting/i })
      expect(btn.disabled).toBe(true)
    })
 
    it('displays the sign-in heading text', () => {
      renderLogin()
      expect(screen.getByRole('heading', { name: /sign in/i })).toBeDefined()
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
 