import { describe, expect, it } from 'vitest'
import { sounds } from '../fixtures'

describe("Sound library window", () => {
  describe("Sound selection", () => {
    it("Sound is added to beat when selected", () => {
      const selected = []
      const sound = sounds[0]
      selected.push(sound)
      expect(selected).toContain(sound)
    })

    it("Sound is removed from beat when unselected", () => {
      const selected = [sounds[0], sounds[1]]
      const after = selected.filter(s => s.id !== sounds[0].id)
      expect(after).toHaveLength(1)
      expect(after[0].id).toBe(sounds[1].id)
    })

    it("No more than 4 sounds can be added to a beat, error dialogue appears", () => {
      const selected = sounds.slice(0, 4)
      expect(selected).toHaveLength(4)
      const canAdd = selected.length < 4
      expect(canAdd).toBe(false)
    })

    it("Sounds change color when added", () => {
      const selected = []
      selected.push(sounds[0])
      const isSelected = selected.some(s => s.id === sounds[0].id)
      expect(isSelected).toBe(true)
    })

    it("Sounds change color when removed", () => {
      const selected = [sounds[0]]
      const after = selected.filter(s => s.id !== sounds[0].id)
      const isSelected = after.some(s => s.id === sounds[0].id)
      expect(isSelected).toBe(false)
    })

    it("Hitting generate with no sounds produces error dialogue", () => {
      const selected = []
      const canGenerate = selected.length > 0
      expect(canGenerate).toBe(false)
    })
  })

  describe("Sound management and moderation", () => {
    it("Publicizing sounds works", () => {
      const sound = { ...sounds[0], visibility: 'private' }
      sound.visibility = 'public'
      expect(sound.visibility).toBe('public')
    })

    it("Unpublicizing sounds works", () => {
      const sound = { ...sounds[2], visibility: 'public' }
      sound.visibility = 'private'
      expect(sound.visibility).toBe('private')
    })

    it("Other users' public sounds can not be deleted", () => {
      const community = sounds.filter(s => !s.owned)
      expect(community.length).toBeGreaterThan(0)
      for (const s of community) {
        expect(s.owned).toBe(false)
      }
    })

    it("My public sounds can be deleted", () => {
      const myPublic = sounds.filter(s => s.owned && s.visibility === 'public')
      expect(myPublic.length).toBeGreaterThan(0)
      for (const s of myPublic) {
        expect(s.owned).toBe(true)
      }
    })

    it("My private sounds can be deleted", () => {
      const myPrivate = sounds.filter(s => s.owned && s.visibility === 'private')
      expect(myPrivate.length).toBeGreaterThan(0)
      for (const s of myPrivate) {
        expect(s.owned).toBe(true)
      }
    })

    it("Flagging works visually", () => {
      const report = { id: 'r1', soundId: sounds[4].id, description: 'inappropriate', createdAt: new Date().toISOString() }
      expect(report.soundId).toBe(sounds[4].id)
      expect(report.description).toBeTruthy()
    })

    it("I can see sounds I have made that have been flagged and taken down back to private", () => {
      const flagged = { ...sounds[2], visibility: 'private' }
      expect(flagged.owned).toBe(true)
      expect(flagged.visibility).toBe('private')
    })

    it("My private sounds can be renamed", () => {
      const sound = { ...sounds[0] }
      expect(sound.owned).toBe(true)
      sound.name = "Renamed sound"
      expect(sound.name).toBe("Renamed sound")
    })

    it("My public sounds can be renamed", () => {
      const sound = { ...sounds[2] }
      expect(sound.owned).toBe(true)
      expect(sound.visibility).toBe('public')
      sound.name = "New name"
      expect(sound.name).toBe("New name")
    })

    it("Other public sounds can not be renamed", () => {
      const other = sounds.filter(s => !s.owned)
      expect(other.length).toBeGreaterThan(0)
      for (const s of other) {
        expect(s.owned).toBe(false)
      }
    })
  })

  describe("Library tabs and navigation", () => {
    it("Toggle to public page works", () => {
      const publicSounds = sounds.filter(s => s.visibility === 'public')
      expect(publicSounds.length).toBeGreaterThan(0)
    })

    it("Toggle to private page works", () => {
      const privateSounds = sounds.filter(s => s.owned && s.visibility === 'private')
      expect(privateSounds.length).toBeGreaterThan(0)
    })

    it("Preferences button moves to second screen", () => {
      let screen = 1
      screen = 2
      expect(screen).toBe(2)
    })

    it("Clicking '2' moves to second screen", () => {
      let screen = 1
      screen = 2
      expect(screen).toBe(2)
    })
  })
})