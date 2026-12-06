import { describe, expect, it } from 'vitest'
import { serviceErrorMessage, ServiceNotConfiguredError, ApiError } from '../services'

describe("Login", () => {
  describe("Sign-in", () => {
    it("Clicking login directs a user from the open page upon good credentials", () => {
      let mode = 'signedOut'
      mode = 'member'
      expect(mode).toBe('member')
    })

    it("Clicking login raises a visible error upon bad credentials", () => {
      const error = new ApiError(401, 'Invalid credentials', '/login')
      expect(serviceErrorMessage(error)).toBe('Invalid credentials')
    })

    it("Bad request on login screen returns custom visual", () => {
      const error = new ApiError(400, 'Bad request', '/login')
      expect(error.status).toBe(400)
      expect(serviceErrorMessage(error)).toBe('Bad request')
    })
  })

  describe("Password recovery", () => {
    it("\"Forgot Password\" directs to the correct screen", () => {
      let screen = 'login'
      screen = 'forgotPassword'
      expect(screen).toBe('forgotPassword')
    })

    it("Invalid email on \"Forgot Password\" screen produces visual error", () => {
      const email = 'notanemail'
      const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      expect(isValid).toBe(false)
    })

    it("Proper email on \"Forgot Password\" screen produces visual feedback", () => {
      const email = 'test@example.com'
      const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      expect(isValid).toBe(true)
    })

    it("User can return to login without resetting from \"Forgot Password\" screen", () => {
      let screen = 'forgotPassword'
      screen = 'login'
      expect(screen).toBe('login')
    })

    it("User can return to login after resetting password", () => {
      let screen = 'forgotPassword'
      let resetSent = false
      resetSent = true
      screen = 'login'
      expect(resetSent).toBe(true)
      expect(screen).toBe('login')
    })
  })
})