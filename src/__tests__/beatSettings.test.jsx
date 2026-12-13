
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
import { MIN_TEMPO, MAX_TEMPO } from '../model'
import { ApiError } from '../services'

// hoisted mock fns so they work inside vi.mock factories
const mockSetSoundCategory = vi.hoisted(() => vi.fn())
const mockSetGeneratedBeatId = vi.hoisted(() => vi.fn())
const mockSetPendingGuestBeat = vi.hoisted(() => vi.fn())
const mockGenerate = vi.hoisted(() => vi.fn())
const mockGetOutput = vi.hoisted(() => vi.fn())

vi.mock('../session', () => ({ useSession: vi.fn() }))

vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    healthService: { get: vi.fn().mockResolvedValue({ status: 'ok' }) },
    soundService: { list: vi.fn().mockResolvedValue([]) },
    beatService: { generate: mockGenerate, getOutput: mockGetOutput, claim: vi.fn() },
    profileService: { get: vi.fn().mockResolvedValue({ id: '1', username: 'Test', email: 'test@test.com' }) },
  }
})

// the beat page decodes audio, skip that
vi.mock('../audio', async () => {
  const actual = await vi.importActual('../audio')
  return { ...actual, waveformFromUrl: vi.fn().mockResolvedValue([]) }
})

import { useSession } from '../session'

// test sounds
const waveform = [0.2, 0.5, 0.8, 0.4, 0.6, 0.3]
const twoSounds = [
  { id: 'ceramic', name: 'Ceramic tap', creator: 'Alex Morgan', owned: true, visibility: 'private', waveform },
  { id: 'keys', name: 'Keys on the counter', creator: 'Alex Morgan', owned: true, visibility: 'private', waveform },
]

const goodCategories = { ceramic: 'percussion', keys: 'percussion' }

function renderParameters(sessionOverrides = {}) {
  useSession.mockReturnValue({
    mode: 'member',
    guest: false,
    member: true,
    selectedSounds: twoSounds,
    soundCategories: goodCategories,
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    welcomeOpen: false,
    signIn: vi.fn(),
    signOut: vi.fn(),
    enterGuest: vi.fn(),
    consumeReturnTo: vi.fn(() => '/library'),
    toggleSound: vi.fn(),
    updateSelectedSound: vi.fn(),
    removeSound: vi.fn(),
    setSoundCategory: mockSetSoundCategory,
    prepareParameters: vi.fn().mockResolvedValue(true),
    setPendingGuestBeat: mockSetPendingGuestBeat,
    setGeneratedBeatId: mockSetGeneratedBeatId,
    dismissWelcome: vi.fn(),
    ...sessionOverrides,
  })

  return render(
    <MemoryRouter initialEntries={['/parameters']}>
      <App />
    </MemoryRouter>
  )
}

const generateButton = () => screen.getByRole('button', { name: /generate beat/i })

beforeEach(() => {
  vi.clearAllMocks()
  mockGenerate.mockReset()
  mockGenerate.mockResolvedValue({ id: 'beat-123', status: 'queued' })
  mockGetOutput.mockResolvedValue({
    id: 'beat-123',
    name: 'Untitled beat',
    status: 'completed',
    audioUrl: 'https://example.test/beat.wav',
    durationSeconds: 10,
    waveform: []
  })
})

describe('Beat Settings Window', () => {
  describe('Beat preferences', () => {
    it.todo("Advanced preferences menu opens")

    it('renders the tempo slider with correct min and max', () => {
      renderParameters()
      const slider = screen.getByRole('slider', { name: /tempo/i })
      expect(Number(slider.getAttribute('min'))).toBe(MIN_TEMPO)
      expect(Number(slider.getAttribute('max'))).toBe(MAX_TEMPO)
    })

    it('tempo value updates when the slider changes', () => {
      renderParameters()
      fireEvent.change(screen.getByRole('slider', { name: /tempo/i }), {
        target: { value: '140' }
      })
      expect(screen.getByText('140 BPM')).toBeDefined()
    })

    it('duration slider goes from 1 to 30 seconds and starts at 10', () => {
      renderParameters()
      const slider = screen.getByRole('slider', { name: /beat duration/i })
      expect(slider.getAttribute('min')).toBe('1')
      expect(slider.getAttribute('max')).toBe('30')
      expect(slider.value).toBe('10')
    })

    it('genre dropdown renders with all genre options', () => {
      renderParameters()
      const values = [
        ...screen.getByLabelText(/style \/ genre/i).querySelectorAll('option')
      ].map(o => o.value)

      expect(values).toContain('electronic')
      expect(values).toContain('jazz')
      expect(values).toContain('classical')
    })

    it('genre can be changed via the dropdown', () => {
      renderParameters()
      const genreSelect = screen.getByLabelText(/style \/ genre/i)

      fireEvent.change(genreSelect, {
        target: { value: 'jazz' }
      })

      expect(genreSelect.value).toBe('jazz')
    })

    it('Sample roles can be adjusted', () => {
      renderParameters()
      const ceramicSelect = screen.getByLabelText('Ceramic tap')
      expect(screen.getByLabelText('Keys on the counter')).toBeDefined()

      fireEvent.change(ceramicSelect, {
        target: { value: 'ambient' }
      })

      expect(mockSetSoundCategory).toHaveBeenCalledWith('ceramic', 'ambient')
    })
  })

  describe('Generate beat', () => {
    it('renders the Generate beat button', () => {
      renderParameters()
      expect(generateButton().disabled).toBe(false)
    })

    it('clicking Generate sends the right request to beatService.generate', async () => {
      renderParameters()
      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })

      const callArgs = mockGenerate.mock.calls[0][0]

      expect(callArgs.sounds).toEqual([
        { soundId: 'ceramic', category: 'percussion' },
        { soundId: 'keys', category: 'percussion' },
      ])

      expect(callArgs.parameters).toEqual({
        tempo: 120,
        genre: 'electronic',
        durationSeconds: 10
      })

      expect(callArgs.guest).toBe(false)
      expect(callArgs.title).toBeUndefined()
    })

    it('changing tempo, duration, and genre sends the updated values', async () => {
      renderParameters()

      fireEvent.change(screen.getByRole('slider', { name: /tempo/i }), {
        target: { value: '175' }
      })

      fireEvent.change(screen.getByRole('slider', { name: /beat duration/i }), {
        target: { value: '25' }
      })

      fireEvent.change(screen.getByLabelText(/style \/ genre/i), {
        target: { value: 'jazz' }
      })

      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })

      expect(mockGenerate.mock.calls[0][0].parameters).toEqual({
        tempo: 175,
        genre: 'jazz',
        durationSeconds: 25
      })
    })

    it('typed beat name gets sent as the title (trimmed)', async () => {
      renderParameters()

      fireEvent.change(screen.getByLabelText(/beat name/i), {
        target: { value: '  kitchen jam  ' }
      })

      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })

      expect(mockGenerate.mock.calls[0][0].title).toBe('kitchen jam')
    })

    it('blocks generation when fewer than 2 sounds are percussion', async () => {
      renderParameters({
        soundCategories: { ceramic: 'percussion', keys: 'melodic' }
      })

      fireEvent.click(generateButton())

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toMatch(/at least two sounds as percussion/i)
      expect(mockGenerate).not.toHaveBeenCalled()
    })

    it('a single sound needs to be percussion before generating', async () => {
      renderParameters({
        selectedSounds: [twoSounds[0]],
        soundCategories: { ceramic: 'melodic' }
      })

      fireEvent.click(generateButton())

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toMatch(/classify the selected sound as percussion/i)
      expect(mockGenerate).not.toHaveBeenCalled()
    })

    it('guest users send guest: true and their beat gets saved for claiming later', async () => {
      mockGenerate.mockResolvedValue({
        id: 'beat-guest',
        status: 'queued',
        guestToken: 'tok-1'
      })

      renderParameters({
        mode: 'guest',
        guest: true,
        member: false
      })

      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })

      expect(mockGenerate.mock.calls[0][0].guest).toBe(true)

      expect(mockSetPendingGuestBeat).toHaveBeenCalledWith({
        id: 'beat-guest',
        token: 'tok-1'
      })
    })

    it('guest hitting the hourly limit gets an error with a sign in link', async () => {
      mockGenerate.mockRejectedValue(
        new ApiError(
          429,
          'Guest limit reached. Sign in to keep generating.',
          '/beats'
        )
      )

      renderParameters({
        mode: 'guest',
        guest: true,
        member: false
      })

      fireEvent.click(generateButton())

      const alert = await screen.findByRole('alert')
      const link = within(alert).getByRole('link', { name: /sign in/i })

      expect(link.getAttribute('href')).toBe('/login?returnTo=%2Fparameters')
    })

    it('generate button is disabled while generating', async () => {
      mockGenerate.mockReturnValue(new Promise(() => {}))
      renderParameters()

      fireEvent.click(generateButton())

      const btn = await screen.findByRole('button', { name: /generating/i })
      expect(btn.disabled).toBe(true)
    })

    it('shows an error message when beat generation fails', async () => {
      mockGenerate.mockRejectedValue(new Error('Server timed out'))
      renderParameters()

      fireEvent.click(generateButton())

      const alert = await screen.findByRole('alert')
      expect(alert.textContent).toContain('Server timed out')
    })

    it('after generating it saves the beat id and opens the output page for that beat', async () => {
      renderParameters()
      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(mockSetGeneratedBeatId).toHaveBeenCalledWith('beat-123')
      })

      await waitFor(() => {
        expect(mockGetOutput).toHaveBeenCalled()
      })

      expect(mockGetOutput.mock.calls[0][0]).toBe('beat-123')

      expect(
        screen.queryByRole('heading', { name: /set beat parameters/i })
      ).toBeNull()
    })
  })

  describe('Session summary sidebar', () => {
    const summary = () => screen.getByText('Your settings').closest('aside')

    it('displays the number of selected sounds in the summary', () => {
      renderParameters()

      const soundsRow = within(summary())
        .getByText('Sounds')
        .closest('.summary-row')

      expect(within(soundsRow).getByText('2')).toBeDefined()
    })

    it('displays the current tempo, duration, and genre in the summary', () => {
      renderParameters()
      expect(within(summary()).getByText('120 BPM')).toBeDefined()
      expect(within(summary()).getByText('10 seconds')).toBeDefined()
      expect(within(summary()).getByText('electronic')).toBeDefined()
    })

    it('summary shows the typed beat name, or Untitled beat if empty', () => {
      renderParameters()

      expect(within(summary()).getByText('Untitled beat')).toBeDefined()

      fireEvent.change(screen.getByLabelText(/beat name/i), {
        target: { value: 'kitchen jam' }
      })

      expect(within(summary()).getByText('kitchen jam')).toBeDefined()
    })
  })

  describe('Navigation', () => {
    it.todo("Clicking '1' brings us back to selection screen from screen 2")
    it.todo("Clicking 'make a beat' brings us back to selection screen from screen 2")
    it.todo("Clicking '3' brings us to screen 3")

    it("Clicking 'back' brings us back to selection screen from screen 2", async () => {
      renderParameters()

      const backLink = screen.getByRole('link', { name: /back to sounds/i })
      expect(backLink.getAttribute('href')).toBe('/library')

      fireEvent.click(backLink)

      expect(
        await screen.findByRole('heading', { name: /select your sounds/i })
      ).toBeDefined()
    })

    it("Clicking 'generate' brings us to screen 3", async () => {
      renderParameters()
      fireEvent.click(generateButton())

      await waitFor(() => {
        expect(
          screen.queryByRole('heading', { name: /set beat parameters/i })
        ).toBeNull()
      })

      expect(mockGetOutput).toHaveBeenCalled()
    })
  })
})
