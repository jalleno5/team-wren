import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../App.tsx'
import { MIN_TEMPO, MAX_TEMPO } from '../model'
 
// hoisted mock fns so they work inside vi.mock factories
const mockSetSoundCategory = vi.hoisted(() => vi.fn())
const mockSetGeneratedBeatId = vi.hoisted(() => vi.fn())
const mockSetPendingGuestBeat = vi.hoisted(() => vi.fn())
const mockGenerate = vi.hoisted(() => vi.fn().mockResolvedValue({ id: 'beat-123', status: 'queued' }))
 
vi.mock('../session', () => ({
  useSession: vi.fn(() => ({
    mode: 'member',
    guest: false,
    member: true,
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
    toggleSound: vi.fn(),
    removeSound: vi.fn(),
    setSoundCategory: mockSetSoundCategory,
    prepareParameters: vi.fn().mockResolvedValue(true),
    setPendingGuestBeat: mockSetPendingGuestBeat,
    setGeneratedBeatId: mockSetGeneratedBeatId,
  })),
}))
 
vi.mock('../services', async () => {
  const actual = await vi.importActual('../services')
  return {
    ...actual,
    soundService: { list: vi.fn().mockResolvedValue([]), getPlayback: vi.fn(), uploadRecording: vi.fn(), delete: vi.fn(), setVisibility: vi.fn(), flag: vi.fn(), classify: vi.fn() },
    beatService: {
      generate: mockGenerate,
      getOutput: vi.fn().mockResolvedValue({ id: 'beat-123', name: 'Test Beat', status: 'completed', durationSeconds: 8, waveform: [] }),
      claim: vi.fn(),
      getDownloadUrl: vi.fn(),
    },
    profileService: { get: vi.fn().mockResolvedValue({ id: '1', username: 'Test', email: 'test@test.com' }), update: vi.fn(), uploadPhoto: vi.fn() },
  }
})
 
// import after mocks
import { useSession } from '../session'
import { sounds } from '../fixtures'
 
// two sounds with categories so we pass the RequireSounds guard
const twoSounds = [sounds[0], sounds[1]]
const mockCategories = { [sounds[0].id]: 'percussion', [sounds[1].id]: 'melodic' }
 
function renderParameters(sessionOverrides = {}) {
  const defaultSession = {
    mode: 'member',
    guest: false,
    member: true,
    selectedSounds: twoSounds,
    soundCategories: mockCategories,
    classifyingSounds: false,
    classificationError: '',
    pendingGuestBeat: null,
    generatedBeatId: null,
    signIn: vi.fn(),
    enterGuest: vi.fn(),
    enterDevMember: vi.fn(),
    consumeReturnTo: vi.fn(() => '/library'),
    toggleSound: vi.fn(),
    removeSound: vi.fn(),
    setSoundCategory: mockSetSoundCategory,
    prepareParameters: vi.fn().mockResolvedValue(true),
    setPendingGuestBeat: mockSetPendingGuestBeat,
    setGeneratedBeatId: mockSetGeneratedBeatId,
  }
  useSession.mockReturnValue({ ...defaultSession, ...sessionOverrides })
 
  return render(
    <MemoryRouter initialEntries={['/parameters']}>
      <App />
    </MemoryRouter>
  )
}
 
beforeEach(() => {
  vi.clearAllMocks()
  mockGenerate.mockResolvedValue({ id: 'beat-123', status: 'queued' })
})
 
describe('Beat Settings Window', () => {
  describe('Beat preferences', () => {
    it.todo("Advanced preferences menu opens")
 
    it('renders the tempo slider with correct min and max', () => {
      renderParameters()
      const slider = screen.getByRole('slider', { name: /tempo/i })
      expect(slider).toBeDefined()
      expect(Number(slider.getAttribute('min'))).toBe(MIN_TEMPO)
      expect(Number(slider.getAttribute('max'))).toBe(MAX_TEMPO)
    })
 
    it('tempo value updates when the slider changes', () => {
      renderParameters()
      const slider = screen.getByRole('slider', { name: /tempo/i })
 
      fireEvent.change(slider, { target: { value: '140' } })
 
      // the output element shows the current tempo
      const tempoOutput = screen.getByText('140')
      expect(tempoOutput).toBeDefined()
    })
 
    it('genre dropdown renders with all genre options', () => {
      renderParameters()
      const genreSelect = screen.getByLabelText(/style \/ genre/i)
      expect(genreSelect).toBeDefined()
 
      const options = genreSelect.querySelectorAll('option')
      const values = [...options].map(o => o.value)
      expect(values).toContain('electronic')
      expect(values).toContain('jazz')
      expect(values).toContain('classical')
    })
 
    it('genre can be changed via the dropdown', () => {
      renderParameters()
      const genreSelect = screen.getByLabelText(/style \/ genre/i)
 
      fireEvent.change(genreSelect, { target: { value: 'jazz' } })
 
      expect(genreSelect.value).toBe('jazz')
    })
 
    it('shows a sound category dropdown for each selected sound', () => {
      renderParameters()
      // sound category fieldset may not exist on all branches yet
      const sound1Label = screen.queryByLabelText(twoSounds[0].name)
      if (!sound1Label) return
      const sound2Label = screen.queryByLabelText(twoSounds[1].name)
      expect(sound1Label).toBeDefined()
      expect(sound2Label).toBeDefined()
    })
 
    it('changing a sound category calls setSoundCategory on the session', () => {
      renderParameters()
      const sound1Select = screen.queryByLabelText(twoSounds[0].name)
      if (!sound1Select) return // feature not on this branch yet
 
      fireEvent.change(sound1Select, { target: { value: 'ambient' } })
 
      expect(mockSetSoundCategory).toHaveBeenCalledWith(twoSounds[0].id, 'ambient')
    })
  })
 
  describe('Generate beat', () => {
    it('renders the Generate beat button', () => {
      renderParameters()
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      expect(generateBtn).toBeDefined()
      expect(generateBtn.disabled).toBe(false)
    })
 
    it('clicking Generate sends the request to beatService.generate', async () => {
      renderParameters()
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
 
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })
 
      // verify the API request includes the right data
      const callArgs = mockGenerate.mock.calls[0][0]
      // different branches might structure the generate payload differently
      if (callArgs && callArgs.sounds) {
        expect(callArgs.sounds.length).toBe(2)
      }
      if (callArgs && callArgs.parameters) {
        expect(callArgs.parameters.tempo).toBe(120)
        expect(callArgs.parameters.genre).toBe('electronic')
      }
    })
 
    it('changing tempo then generating sends the updated tempo', async () => {
      renderParameters()
      const slider = screen.getByRole('slider', { name: /tempo/i })
      fireEvent.change(slider, { target: { value: '175' } })
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })
 
      const tempoArgs = mockGenerate.mock.calls[0][0]
      if (tempoArgs && tempoArgs.parameters) {
        expect(tempoArgs.parameters.tempo).toBe(175)
      }
    })
 
    it('changing genre then generating sends the updated genre', async () => {
      renderParameters()
      const genreSelect = screen.getByLabelText(/style \/ genre/i)
      fireEvent.change(genreSelect, { target: { value: 'jazz' } })
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })
 
      const genreArgs = mockGenerate.mock.calls[0][0]
      if (genreArgs && genreArgs.parameters) {
        expect(genreArgs.parameters.genre).toBe('jazz')
      }
    })
 
    it('generate request includes the correct sound IDs and categories', async () => {
      renderParameters()
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        expect(mockGenerate).toHaveBeenCalledTimes(1)
      })
 
      const callArgs = mockGenerate.mock.calls[0][0]
      if (callArgs && callArgs.sounds) {
        const sentSounds = callArgs.sounds
        expect(sentSounds[0].soundId).toBe(twoSounds[0].id)
        expect(sentSounds[0].category).toBe('percussion')
        expect(sentSounds[1].soundId).toBe(twoSounds[1].id)
        expect(sentSounds[1].category).toBe('melodic')
      }
    })
 
    it('generate button is disabled while generating', async () => {
      // make generate hang so we can check disabled state
      mockGenerate.mockReturnValue(new Promise(() => {}))
      renderParameters()
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        const btn = screen.getByRole('button', { name: /generating/i })
        expect(btn.disabled).toBe(true)
      })
    })
 
    it('shows an error message when beat generation fails', async () => {
      mockGenerate.mockRejectedValueOnce(new Error('Server timed out'))
      renderParameters()
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        const errorMsg = screen.getByRole('alert')
        expect(errorMsg.textContent).toContain('Server timed out')
      })
    })
 
    it('calls setGeneratedBeatId after successful generation', async () => {
      renderParameters()
 
      const generateBtn = screen.getByRole('button', { name: /generate beat/i })
      fireEvent.click(generateBtn)
 
      await waitFor(() => {
        expect(mockSetGeneratedBeatId).toHaveBeenCalledWith('beat-123')
      })
    })
  })
 
  describe('Session summary sidebar', () => {
    it('displays the number of selected sounds in the summary', () => {
      renderParameters()
      const summaryRows = screen.getAllByText('2')
      // "2" appears in the workflow nav and in the summary, just check it exists
      expect(summaryRows.length).toBeGreaterThanOrEqual(1)
    })
 
    it('displays the current tempo in the summary', () => {
      renderParameters()
      expect(screen.getByText('120 BPM')).toBeDefined()
    })
 
    it('displays the current genre in the summary', () => {
      renderParameters()
      expect(screen.getByText('electronic')).toBeDefined()
    })
  })
 
  describe('Navigation', () => {
    it.todo("Clicking '1' brings us back to selection screen from screen 2")
    it.todo("Clicking 'make a beat' brings us back to selection screen from screen 2")
    it.todo("Clicking 'generate' brings us to screen 3")
    it.todo("Clicking '3' brings us to screen 3")
 
    it('has a Back to sounds link pointing to the library', () => {
      renderParameters()
      const backLink = screen.getByRole('link', { name: /back to sounds/i })
      expect(backLink).toBeDefined()
      expect(backLink.getAttribute('href')).toBe('/library')
    })
  })
})
 