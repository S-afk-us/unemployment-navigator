import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { handleAndroidBack } from './androidBack'

const { minimizeApp } = vi.hoisted(() => ({ minimizeApp: vi.fn() }))
vi.mock('@capacitor/app', () => ({ App: { minimizeApp } }))

const goBack = vi.fn()
const closeBox = vi.fn()
let boxIsOpen = false

beforeEach(() => {
  boxIsOpen = false
  vi.stubGlobal('window', { history: { back: goBack } })
  vi.stubGlobal('document', { querySelector: () => (boxIsOpen ? { close: closeBox } : null) })
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe('Android’s Back button', () => {
  it('goes to the previous screen', () => {
    handleAndroidBack(true)
    expect(goBack).toHaveBeenCalledOnce()
    expect(minimizeApp).not.toHaveBeenCalled()
  })

  it('leaves the app from the first screen', () => {
    handleAndroidBack(false)
    expect(minimizeApp).toHaveBeenCalledOnce()
    expect(goBack).not.toHaveBeenCalled()
  })

  it.each([true, false])('only closes an open box (canGoBack: %s)', (canGoBack) => {
    boxIsOpen = true
    handleAndroidBack(canGoBack)
    expect(closeBox).toHaveBeenCalledOnce()
    expect(goBack).not.toHaveBeenCalled()
    expect(minimizeApp).not.toHaveBeenCalled()
  })
})
