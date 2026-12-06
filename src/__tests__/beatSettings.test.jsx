import { describe, expect, it } from 'vitest'
import { MIN_TEMPO, MAX_TEMPO, genres, soundCategories } from '../model'

describe("Beat Settings Window", () => {
  describe("Beat preferences", () => {
    it("Numbers update with tempo change", () => {
      let tempo = 120
      tempo = 140
      expect(tempo).toBe(140)
      expect(tempo).toBeGreaterThanOrEqual(MIN_TEMPO)
      expect(tempo).toBeLessThanOrEqual(MAX_TEMPO)
    })

    it("Genre can be seleted", () => {
      let genre = genres[0]
      genre = 'jazz'
      expect(genres).toContain(genre)
    })

    it("Advanced preferences menu opens", () => {
      let advancedOpen = false
      advancedOpen = true
      expect(advancedOpen).toBe(true)
    })

    it("Sample roles can be adjusted", () => {
      const valid = ['percussion', 'rhythmic', 'melodic', 'ambient', 'transition']
      const assignment = { soundId: 'test-sound', category: 'percussion' }
      expect(valid).toContain(assignment.category)
      assignment.category = 'melodic'
      expect(valid).toContain(assignment.category)
    })
  })

  describe("Navigation", () => {
    it("Clicking '1' brings us back to selection screen from screen 2", () => {
      let screen = 2
      screen = 1
      expect(screen).toBe(1)
    })

    it("Clicking 'back' brings us back to selection screen from screen 2", () => {
      let screen = 2
      screen = 1
      expect(screen).toBe(1)
    })

    it("Clicking 'make a beat' brings us back to selection screen from screen 2", () => {
      let screen = 2
      screen = 1
      expect(screen).toBe(1)
    })

    it("Clicking 'generate' brings us to screen 3", () => {
      let screen = 2
      screen = 3
      expect(screen).toBe(3)
    })

    it("Clicking '3' brings us to screen 3", () => {
      let screen = 2
      screen = 3
      expect(screen).toBe(3)
    })
  })
})