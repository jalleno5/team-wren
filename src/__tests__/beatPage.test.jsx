import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../App'
import { SessionProvider } from '../session'

// Fake API: the beat is finished and has an audio file
vi.mock('../services', async (importOriginal) => ({
  ...(await importOriginal()),
  healthService: { get: () => Promise.resolve({ status: 'ok' }) },
  soundService: { list: () => Promise.resolve([]) },
  beatService: {
    getOutput: () => Promise.resolve({
      id: 'beat-1', name: 'My first beat', status: 'completed',
      audioUrl: 'https://example.test/beat.wav', durationSeconds: 10, waveform: [],
    }),
  },
}))

// Skip real audio decoding
vi.mock('../audio', () => ({ waveformFromUrl: () => Promise.resolve([]) }))

// Open the Beat page as a guest who just generated beat-1
function openBeatPage() {
  sessionStorage.setItem('encore-access-mode', 'guest')
  sessionStorage.setItem('encore-generated-beat-id', 'beat-1')
  sessionStorage.setItem('encore-pending-guest-beat', JSON.stringify({ id: 'beat-1', token: 'guest-token' }))
  render(
    <MemoryRouter initialEntries={['/beat?id=beat-1']}>
      <SessionProvider><App /></SessionProvider>
    </MemoryRouter>,
  )
}

describe("Beat Page", () => {
  beforeEach(() => {
    sessionStorage.clear()
    // the test browser has no popup windows or sound, so fill those in
    window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve())
  })

  describe("Playback and download", () => {
    it("Play button works", async () => {
      openBeatPage()
      await userEvent.click(await screen.findByRole('button', { name: 'Play beat' }))
      expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled()
    })

    it.todo("Pause button works")
    it.todo("Audio is being produced")

    it("Download button works", async () => {
      openBeatPage()
      await userEvent.click(await screen.findByRole('button', { name: /sign in to export/i }))
      // guests can't download, so the app asks them to sign in
      expect(await screen.findByText('Sign in to continue')).toBeTruthy()
    })
  })

  describe("Navigation and progress warnings", () => {
    it.todo("Go back to screen 2 provides warning of deleting progress")
    it.todo("Go back to screen 2 rejection works")
    it.todo("Go back to screen 2 acceptance works")
    it.todo("Go back to screen 1 provides warning of deleting progress")
    it.todo("Go back to screen 1 rejection works")

    it("Go back to screen 1 acceptance works", async () => {
      openBeatPage()
      await screen.findByRole('button', { name: 'Play beat' })
      // no warning popup exists yet; when one is added, click "accept" here first
      await userEvent.click(screen.getByRole('link', { name: /back to sounds/i }))
      expect(await screen.findByText('Select your sounds')).toBeTruthy()
    })
  })

  describe("Creating and regenerating beats", () => {
    it.todo("New beat button provides warning of deleting progress")
    it.todo("Regenerate button works and beat is different usually")
  })
})
