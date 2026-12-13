import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
 
// hoisted mock functions so they're available inside vi.mock factories
const mockToggleSound = vi.hoisted(() => vi.fn(() => true))
const mockRemoveSound = vi.hoisted(() => vi.fn())
const mockPrepareParameters = vi.hoisted(() => vi.fn().mockResolvedValue(true))
const mockSoundList = vi.hoisted(() => vi.fn().mockResolvedValue([]))
 
vi.mock('../session', () => ({
  useSession: vi.fn(() => ({
    mode: 'guest',
    guest: true,
    member: false,
    selectedSounds: [],
    soundCategories: {},
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    signIn: vi.fn(),
    enterGuest: vi.fn(),
    enterDevMember: vi.fn(),
    consumeReturnTo: vi.fn(() => '/library'),
    toggleSound: mockToggleSound,
    removeSound: mockRemoveSound,
    setSoundCategory: vi.fn(),
    prepareParameters: mockPrepareParameters,
    setPendingGuestBeat: vi.fn(),
    setGeneratedBeatId: vi.fn(),
  })),
}))
 
vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    soundService: {
      list: mockSoundList,
      getPlayback: vi.fn().mockResolvedValue({ url: 'http://localhost/test.wav', trimStartSeconds: 0 }),
      uploadRecording: vi.fn(),
      delete: vi.fn(),
      setVisibility: vi.fn(),
      flag: vi.fn(),
      classify: vi.fn(),
    },
    beatService: { generate: vi.fn(), getOutput: vi.fn(), claim: vi.fn(), getDownloadUrl: vi.fn() },
    profileService: { get: vi.fn().mockResolvedValue({ id: '1', username: 'Test', email: 'test@test.com' }), update: vi.fn(), uploadPhoto: vi.fn() },
  }
})
 
// import after mocks are set up
import { useSession } from '../session'
import { sounds } from '../fixtures'
 
function renderLibrary(sessionOverrides = {}) {
  const defaultSession = {
    mode: 'guest',
    guest: true,
    member: false,
    selectedSounds: [],
    soundCategories: {},
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    signIn: vi.fn(),
    enterGuest: vi.fn(),
    enterDevMember: vi.fn(),
    consumeReturnTo: vi.fn(() => '/library'),
    toggleSound: mockToggleSound,
    removeSound: mockRemoveSound,
    setSoundCategory: vi.fn(),
    prepareParameters: mockPrepareParameters,
    setPendingGuestBeat: vi.fn(),
    setGeneratedBeatId: vi.fn(),
  }
  useSession.mockReturnValue({ ...defaultSession, ...sessionOverrides })
 
  return render(
    <MemoryRouter initialEntries={['/library']}>
      <App />
    </MemoryRouter>
  )
}
 
beforeEach(() => {
  vi.clearAllMocks()
  mockToggleSound.mockReturnValue(true)
  mockSoundList.mockResolvedValue(sounds)
})
 
describe('Sound library window', () => {
  describe('Sound selection', () => {
    it.todo("Sound is removed from beat when unselected")
    it.todo("Sounds change color when added")
    it.todo("Sounds change color when removed")
    it.todo("Hitting generate with no sounds produces error dialogue")
 
    it('renders sound cards from the library', async () => {
      renderLibrary()
      // the library loads sounds via soundService.list which we mocked to return fixture data
      await waitFor(() => {
        expect(screen.getByText('Bottle cap snap')).toBeDefined()
        expect(screen.getByText('Paper bag shuffle')).toBeDefined()
      })
    })
 
    it('clicking Add to beat calls toggleSound with that sound', async () => {
      renderLibrary()
 
      await waitFor(() => {
        expect(screen.getByText('Bottle cap snap')).toBeDefined()
      })
 
      const addButtons = screen.getAllByRole('button', { name: /add to beat/i })
      fireEvent.click(addButtons[0])
 
      expect(mockToggleSound).toHaveBeenCalledTimes(1)
    })
 
    it('selected sound shows Added state via aria-pressed', async () => {
      const selected = [sounds.find(s => s.id === 'bottle')]
      renderLibrary({ selectedSounds: selected })
 
      await waitFor(() => {
        // sound name appears in both the card and the beat tray, so use getAllByText
        expect(screen.getAllByText('Bottle cap snap').length).toBeGreaterThan(0)
      })
 
      // the add/added button for the selected sound has aria-pressed="true"
      const addedBtn = screen.getByRole('button', { pressed: true })
      expect(addedBtn.textContent).toContain('Added')
    })
 
    it('add button is disabled when 4 sounds are already selected', async () => {
      const fourSounds = sounds.slice(0, 4)
      renderLibrary({ selectedSounds: fourSounds })
 
      await waitFor(() => {
        expect(screen.getByText('Paper bag shuffle')).toBeDefined()
      })
 
      // unselected sounds' add buttons should be disabled since we're at max
      const addButtons = screen.getAllByRole('button', { name: /add to beat/i })
      const disabledOnes = addButtons.filter(btn => btn.disabled)
      expect(disabledOnes.length).toBeGreaterThan(0)
    })
 
    it('selected sounds appear in the beat tray sidebar', async () => {
      const selected = [sounds.find(s => s.id === 'bottle'), sounds.find(s => s.id === 'paper')]
      renderLibrary({ selectedSounds: selected })
 
      await waitFor(() => {
        // the tray shows track numbers and remove buttons for each selected sound
        const removeButtons = screen.getAllByRole('button', { name: /remove/i })
        expect(removeButtons.length).toBe(2)
      })
    })
 
    it('clicking remove in the tray calls removeSound', async () => {
      const selected = [sounds.find(s => s.id === 'bottle')]
      renderLibrary({ selectedSounds: selected })
 
      await waitFor(() => {
        expect(screen.getByRole('button', { name: /remove bottle cap snap/i })).toBeDefined()
      })
 
      fireEvent.click(screen.getByRole('button', { name: /remove bottle cap snap/i }))
      expect(mockRemoveSound).toHaveBeenCalledWith('bottle')
    })
  })
 
  describe('Sound management and moderation', () => {
    it.todo("Publicizing sounds works")
    it.todo("Unpublicizing sounds works")
    it.todo("Other users' public sounds can not be deleted")
    it.todo("My public sounds can be deleted")
    it.todo("My private sounds can be deleted")
    it.todo("Flagging works visually")
    it.todo("I can see sounds I have made that have been flagged and taken down back to private")
    it.todo("My private sounds can be renamed")
    it.todo("My public sounds can be renamed")
    it.todo("Other public sounds can not be renamed")
  })
 
  describe('Library tabs and navigation', () => {
    it('renders the Community and My sounds tabs', async () => {
      renderLibrary()
 
      await waitFor(() => {
        const tabs = screen.getAllByRole('tab')
        expect(tabs.length).toBe(2)
      })
 
      expect(screen.getByRole('tab', { name: /my sounds/i })).toBeDefined()
      expect(screen.getByRole('tab', { name: /community/i })).toBeDefined()
    })
 
    it('community tab is active by default for guest users', async () => {
      renderLibrary()
 
      await waitFor(() => {
        const communityTab = screen.getByRole('tab', { name: /community/i })
        expect(communityTab.getAttribute('aria-selected')).toBe('true')
      })
    })
 
    it('continue button is disabled when no sounds are selected', async () => {
      renderLibrary({ selectedSounds: [] })
 
      await waitFor(() => {
        const continueBtn = screen.getByRole('button', { name: /select at least one sound to continue/i })
        expect(continueBtn.disabled).toBe(true)
      })
    })
 
    it('continue button is enabled when sounds are selected', async () => {
      const selected = [sounds[0]]
      renderLibrary({ selectedSounds: selected })
 
      await waitFor(() => {
        // continue can be a button or a link depending on the branch
        const continueBtn = screen.queryByRole('button', { name: /continue to parameters/i })
          || document.querySelector('.continue-action:not([disabled])')
        expect(continueBtn).not.toBeNull()
        if (continueBtn.tagName === 'A') {
          expect(continueBtn.getAttribute('href')).toBe('/parameters')
          expect(continueBtn.getAttribute('aria-disabled')).not.toBe('true')
        } else {
          expect(continueBtn.disabled).toBe(false)
        }
      })
    })
 
    it('search input is rendered and has the right aria-label', async () => {
      renderLibrary()
 
      await waitFor(() => {
        const searchInput = screen.getByLabelText(/search sounds/i)
        expect(searchInput).toBeDefined()
      })
    })
 
    it('typing in search triggers a new API call with the query', async () => {
      renderLibrary()
 
      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalled()
      })
 
      mockSoundList.mockClear()
      const searchInput = screen.getByLabelText(/search sounds/i)
      fireEvent.change(searchInput, { target: { value: 'bottle' } })
 
      // useEffect fires on query change, triggering another soundService.list call
      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalled()
        const callArgs = mockSoundList.mock.calls[0][0]
        expect(callArgs.query).toBe('bottle')
      })
    })
 
    it('switching to My sounds tab as a member changes the API scope', async () => {
      // members default to 'mine' tab, so we need to click Community first, then back to My sounds
      renderLibrary({ mode: 'member', guest: false, member: true })
 
      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalled()
      })
 
      // first call should be scope 'mine' since members start on My sounds tab
      expect(mockSoundList.mock.calls[0][0].scope).toBe('mine')
 
      // switch to Community
      mockSoundList.mockClear()
      fireEvent.click(screen.getByRole('tab', { name: /community/i }))
 
      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalled()
        expect(mockSoundList.mock.calls[0][0].scope).toBe('public')
      })
    })
 
    it('member starts on My sounds tab by default', async () => {
      renderLibrary({ mode: 'member', guest: false, member: true })
 
      await waitFor(() => {
        const myTab = screen.getByRole('tab', { name: /my sounds/i })
        expect(myTab.getAttribute('aria-selected')).toBe('true')
      })
    })
 
    it('guest user sees guest mode badge', async () => {
      renderLibrary()
 
      await waitFor(() => {
        expect(screen.getByText(/guest mode/i)).toBeDefined()
      })
    })
  })
 
  describe('API interaction', () => {
    it('calls soundService.list on mount to fetch sounds', async () => {
      renderLibrary()
 
      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalled()
      })
 
      // verify it asked for the right scope (community tab for guest)
      const callArgs = mockSoundList.mock.calls[0][0]
      expect(callArgs.scope).toBe('public')
    })
 
    it('shows an error when soundService.list fails', async () => {
      mockSoundList.mockRejectedValueOnce(new Error('Failed to load sounds'))
      renderLibrary()
 
      await waitFor(() => {
        const alert = screen.getByRole('alert')
        expect(alert.textContent).toContain('Failed to load sounds')
      })
    })
 
    it('clicking continue takes you to the parameters page', async () => {
      const selected = [sounds[0]]
      // sound needs a category or RequireSounds bounces us back to the library
      renderLibrary({ selectedSounds: selected, soundCategories: { [sounds[0].id]: 'percussion' } })
 
      let continueBtn
      await waitFor(() => {
        continueBtn = screen.queryByRole('button', { name: /continue to parameters/i })
          || document.querySelector('.continue-action:not([disabled])')
        expect(continueBtn).not.toBeNull()
      })
 
      const isLink = continueBtn.tagName === 'A'
      fireEvent.click(continueBtn)
 
      await waitFor(() => {
        // button version classifies first, link version just navigates
        if (!isLink) expect(mockPrepareParameters).toHaveBeenCalledTimes(1)
        expect(screen.getByRole('heading', { name: /set beat parameters/i })).toBeDefined()
      })
    })
  })
})
 