
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'

// hoisted mock functions
const mockToggleSound = vi.hoisted(() => vi.fn(() => true))
const mockRemoveSound = vi.hoisted(() => vi.fn())
const mockPrepareParameters = vi.hoisted(() => vi.fn())
const mockSoundList = vi.hoisted(() => vi.fn())

vi.mock('../session', () => ({ useSession: vi.fn() }))

vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    healthService: { get: vi.fn().mockResolvedValue({ status: 'ok' }) },
    soundService: {
      list: mockSoundList,
      getPlayback: vi.fn().mockResolvedValue({
        url: 'http://localhost/test.wav',
        trimStartSeconds: 0
      }),
      uploadRecording: vi.fn(),
      delete: vi.fn(),
      setVisibility: vi.fn(),
      rename: vi.fn(),
      flag: vi.fn(),
      classify: vi.fn(),
    },
    beatService: {
      generate: vi.fn(),
      getOutput: vi.fn(),
      claim: vi.fn()
    },
    profileService: {
      get: vi.fn().mockResolvedValue({
        id: '1',
        username: 'Test',
        email: 'test@test.com'
      })
    },
  }
})

import { useSession } from '../session'

// test sounds
const waveform = [0.2, 0.5, 0.8, 0.4, 0.6, 0.3]

const mySounds = [
  { id: 'ceramic', name: 'Ceramic tap', creator: 'Alex Morgan', owned: true, visibility: 'private', waveform },
  { id: 'keys', name: 'Keys on the counter', creator: 'Alex Morgan', owned: true, visibility: 'private', waveform },
]

const communitySounds = [
  { id: 'tin', name: 'Coffee tin kick', creator: 'Alex Morgan', owned: false, visibility: 'public', waveform },
  { id: 'rain', name: 'Rain on the window', creator: 'Sam Lee', owned: false, visibility: 'public', waveform },
  { id: 'bottle', name: 'Bottle cap snap', creator: 'Maya Chen', owned: false, visibility: 'public', waveform },
  { id: 'paper', name: 'Paper bag shuffle', creator: 'Noah Kim', owned: false, visibility: 'public', waveform },
]

const bottle = communitySounds[2]

function renderLibrary(sessionOverrides = {}) {
  useSession.mockReturnValue({
    mode: 'guest',
    guest: true,
    member: false,
    selectedSounds: [],
    soundCategories: {},
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    welcomeOpen: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
    enterGuest: vi.fn(),
    consumeReturnTo: vi.fn(() => '/library'),
    toggleSound: mockToggleSound,
    updateSelectedSound: vi.fn(),
    removeSound: mockRemoveSound,
    setSoundCategory: vi.fn(),
    prepareParameters: mockPrepareParameters,
    setPendingGuestBeat: vi.fn(),
    setGeneratedBeatId: vi.fn(),
    dismissWelcome: vi.fn(),
    ...sessionOverrides,
  })

  return render(
    <MemoryRouter initialEntries={['/library']}>
      <App />
    </MemoryRouter>
  )
}

// find the card belonging to a specific sound
const cardFor = name => screen.getByRole('heading', { name }).closest('article')

beforeEach(() => {
  vi.clearAllMocks()
  mockToggleSound.mockReturnValue(true)

  mockPrepareParameters.mockReset()
  mockPrepareParameters.mockResolvedValue(true)

  mockSoundList.mockReset()
  mockSoundList.mockImplementation(({ scope }) =>
    Promise.resolve(scope === 'mine' ? mySounds : communitySounds)
  )

  // jsdom does not support these dialog methods
  window.HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }

  window.HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})

describe('Sound library window', () => {
  describe('Sound selection', () => {
    it.todo("Sounds change color when added")
    it.todo("Sounds change color when removed")
    it.todo("Hitting generate with no sounds produces error dialogue")

    it('renders sound cards from the library', async () => {
      renderLibrary()

      expect(await screen.findByText('Bottle cap snap')).toBeDefined()
      expect(screen.getByText('Paper bag shuffle')).toBeDefined()
    })

    it('Sound is added to beat when selected', async () => {
      renderLibrary()
      await screen.findByText('Bottle cap snap')

      fireEvent.click(
        within(cardFor('Bottle cap snap'))
          .getByRole('button', { name: /add to beat/i })
      )

      expect(mockToggleSound).toHaveBeenCalledTimes(1)
      expect(mockToggleSound).toHaveBeenCalledWith(bottle)
    })

    it('selected sound shows Added state via aria-pressed', async () => {
      renderLibrary({ selectedSounds: [bottle] })

      await screen.findByRole('heading', { name: 'Bottle cap snap' })

      const btn = within(cardFor('Bottle cap snap'))
        .getByRole('button', { pressed: true })

      expect(btn.textContent).toContain('Added')
    })

    it('No more than 4 sounds can be added to a beat', async () => {
      const four = [
        mySounds[0],
        mySounds[1],
        communitySounds[0],
        communitySounds[1]
      ]

      renderLibrary({ selectedSounds: four })
      await screen.findByText('Paper bag shuffle')

      const addButtons = screen.getAllByRole('button', {
        name: /add to beat/i
      })

      const disabledOnes = addButtons.filter(btn => btn.disabled)

      expect(addButtons.length).toBeGreaterThan(0)
      expect(disabledOnes.length).toBe(addButtons.length)
    })

    it('shows an error if toggleSound says the beat is full', async () => {
      mockToggleSound.mockReturnValue(false)
      renderLibrary()
      await screen.findByText('Bottle cap snap')

      fireEvent.click(
        within(cardFor('Bottle cap snap'))
          .getByRole('button', { name: /add to beat/i })
      )

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toMatch(/up to four sounds/i)
    })

    it('selected sounds appear in the beat tray sidebar', async () => {
      renderLibrary({
        selectedSounds: [bottle, communitySounds[3]]
      })

      await waitFor(() => {
        expect(
          screen.getAllByRole('button', { name: /^remove/i }).length
        ).toBe(2)
      })
    })

    it('Sound is removed from beat when unselected', async () => {
      renderLibrary({ selectedSounds: [bottle] })

      fireEvent.click(
        await screen.findByRole('button', {
          name: /remove bottle cap snap/i
        })
      )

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
    it.todo("Preferences button moves to second screen")
    it.todo("Clicking '2' moves to second screen")

    it('renders the Community and My sounds tabs', async () => {
      renderLibrary()

      expect((await screen.findAllByRole('tab')).length).toBe(2)

      expect(
        screen.getByRole('tab', { name: /my sounds/i })
      ).toBeDefined()

      expect(
        screen.getByRole('tab', { name: /community/i })
      ).toBeDefined()
    })

    it('community tab is active by default for guest users', async () => {
      renderLibrary()

      const communityTab = await screen.findByRole('tab', {
        name: /community/i
      })

      expect(communityTab.getAttribute('aria-selected')).toBe('true')
    })

    it('member starts on My sounds tab by default', async () => {
      renderLibrary({
        mode: 'member',
        guest: false,
        member: true
      })

      const myTab = await screen.findByRole('tab', {
        name: /my sounds/i
      })

      expect(myTab.getAttribute('aria-selected')).toBe('true')
    })

    it('Toggle to public page works', async () => {
      renderLibrary({
        mode: 'member',
        guest: false,
        member: true
      })

      await screen.findByText('Ceramic tap')

      fireEvent.click(
        screen.getByRole('tab', { name: /community/i })
      )

      expect(
        screen.getByRole('tab', { name: /community/i })
          .getAttribute('aria-selected')
      ).toBe('true')

      expect(screen.getByText('Bottle cap snap')).toBeDefined()
      expect(screen.queryByText('Ceramic tap')).toBeNull()
    })

    it('Toggle to private page works', async () => {
      renderLibrary({
        mode: 'member',
        guest: false,
        member: true
      })

      await screen.findByText('Ceramic tap')

      fireEvent.click(
        screen.getByRole('tab', { name: /community/i })
      )

      fireEvent.click(
        screen.getByRole('tab', { name: /my sounds/i })
      )

      expect(
        screen.getByRole('tab', { name: /my sounds/i })
          .getAttribute('aria-selected')
      ).toBe('true')

      expect(screen.getByText('Ceramic tap')).toBeDefined()
    })

    it('guest clicking My sounds gets asked to sign in instead', async () => {
      renderLibrary()
      await screen.findByText('Bottle cap snap')

      fireEvent.click(
        screen.getByRole('tab', { name: /my sounds/i })
      )

      expect(
        await screen.findByText(/sign in to access your private sound library/i)
      ).toBeDefined()

      expect(
        screen.getByRole('tab', { name: /community/i })
          .getAttribute('aria-selected')
      ).toBe('true')
    })

    it('continue button is disabled when no sounds are selected', async () => {
      renderLibrary()

      const continueBtn = await screen.findByRole('button', {
        name: /select at least one sound to continue/i
      })

      expect(continueBtn.disabled).toBe(true)
    })

    it('continue button is enabled when sounds are selected', async () => {
      renderLibrary({ selectedSounds: [bottle] })

      const continueBtn = await screen.findByRole('button', {
        name: /continue to parameters/i
      })

      expect(continueBtn.disabled).toBe(false)
    })

    it('continue button says Classifying and is disabled while sounds are being classified', async () => {
      renderLibrary({
        selectedSounds: [bottle],
        classifyingSounds: true
      })

      const btn = await screen.findByRole('button', {
        name: /classifying sounds/i
      })

      expect(btn.disabled).toBe(true)
    })

    it('search input is rendered and has the right aria-label', async () => {
      renderLibrary()

      expect(
        await screen.findByLabelText(/search sounds/i)
      ).toBeDefined()
    })

    it('search filters sounds by name', async () => {
      renderLibrary()

      await screen.findByText('Bottle cap snap')
      await screen.findByText('Paper bag shuffle')

      fireEvent.change(screen.getByLabelText(/search sounds/i), {
        target: { value: 'bottle' }
      })

      expect(screen.getByText('Bottle cap snap')).toBeDefined()
      expect(screen.queryByText('Paper bag shuffle')).toBeNull()
    })

    it('search does not care about upper or lower case', async () => {
      renderLibrary()
      await screen.findByText('Bottle cap snap')

      fireEvent.change(screen.getByLabelText(/search sounds/i), {
        target: { value: 'BOTTLE' }
      })

      expect(screen.getByText('Bottle cap snap')).toBeDefined()
      expect(screen.queryByText('Rain on the window')).toBeNull()
    })

    it('guest user sees guest mode badge', async () => {
      renderLibrary()

      expect(
        await screen.findByText(/guest mode/i)
      ).toBeDefined()
    })
  })

  describe('API interaction', () => {
    it('guests only load community sounds on mount', async () => {
      renderLibrary()
      await screen.findByText('Bottle cap snap')

      expect(mockSoundList).toHaveBeenCalledTimes(1)
      expect(mockSoundList.mock.calls[0][0].scope).toBe('public')
    })

    it('members load both their sounds and community sounds on mount', async () => {
      renderLibrary({
        mode: 'member',
        guest: false,
        member: true
      })

      await waitFor(() => {
        expect(mockSoundList).toHaveBeenCalledTimes(2)
      })

      const scopes = mockSoundList.mock.calls.map(
        call => call[0].scope
      )

      expect(scopes).toEqual(['mine', 'public'])
    })

    it('tab counts match how many sounds came back from the API', async () => {
      renderLibrary({
        mode: 'member',
        guest: false,
        member: true
      })

      await screen.findByText('Ceramic tap')

      await waitFor(() => {
        expect(
          within(screen.getByRole('tab', { name: /my sounds/i }))
            .getByText('2')
        ).toBeDefined()

        expect(
          within(screen.getByRole('tab', { name: /community/i }))
            .getByText('4')
        ).toBeDefined()
      })
    })

    it('shows an error when soundService.list fails', async () => {
      mockSoundList.mockRejectedValue(new Error('Failed to load sounds'))
      renderLibrary()

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('Failed to load sounds')
    })

    it('continue calls prepareParameters then goes to the parameters page', async () => {
      renderLibrary({
        selectedSounds: [bottle],
        soundCategories: { bottle: 'percussion' }
      })

      fireEvent.click(
        await screen.findByRole('button', {
          name: /continue to parameters/i
        })
      )

      await waitFor(() => {
        expect(mockPrepareParameters).toHaveBeenCalledTimes(1)
      })

      expect(
        await screen.findByRole('heading', {
          name: /set beat parameters/i
        })
      ).toBeDefined()
    })

    it('stays on the library if classifying the sounds fails', async () => {
      mockPrepareParameters.mockResolvedValue(false)

      renderLibrary({
        selectedSounds: [bottle],
        soundCategories: { bottle: 'percussion' }
      })

      fireEvent.click(
        await screen.findByRole('button', {
          name: /continue to parameters/i
        })
      )

      await waitFor(() => {
        expect(mockPrepareParameters).toHaveBeenCalledTimes(1)
      })

      expect(
        screen.getByRole('heading', { name: /select your sounds/i })
      ).toBeDefined()

      expect(
        screen.queryByRole('heading', { name: /set beat parameters/i })
      ).toBeNull()
    })

    it('shows the classification error from the session', async () => {
      renderLibrary({
        selectedSounds: [bottle],
        classificationError: 'Could not classify Bottle cap snap.'
      })

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('Could not classify Bottle cap snap.')
    })
  })
})
