import { beforeEach, describe, expect, it, vi } from 'vitest'

const root = vi.hoisted(() => ({
  render: vi.fn(),
  createRoot: vi.fn(),
}))

root.createRoot.mockReturnValue({
  render: root.render,
})

vi.mock('react-dom/client', () => ({
  createRoot: root.createRoot,
}))

describe('Maya bootstrap', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>'
  })

  it('mounts Maya into the application root', async () => {
    const element = document.getElementById('root')

    await import('../src/main')

    expect(root.createRoot).toHaveBeenCalledWith(element)
    expect(root.render).toHaveBeenCalledTimes(1)
  })
})

it('keeps the UI mounted if native registration fails', async () => {
  vi.resetModules()
  vi.doMock('../src/android', async (original) => ({
    ...await original<typeof import('../src/android')>(),
    connectAndroid: vi.fn().mockRejectedValue(new Error('plugin unavailable')),
  }))
  document.body.innerHTML = '<div id="root"></div>'
  await import('../src/main')
  expect(document.documentElement.dataset.nativeStatus).toBe('unavailable')
  vi.doUnmock('../src/android')
})
