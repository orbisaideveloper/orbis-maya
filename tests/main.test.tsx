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


it('mounts the UI before asynchronous native registration finishes', async () => {
  vi.resetModules()
  root.render.mockClear()
  let finish!: () => void
  const pending = new Promise<void>((resolve) => { finish = resolve })
  vi.doMock('../src/android', async (original) => ({
    ...await original<typeof import('../src/android')>(),
    connectAndroid: vi.fn().mockReturnValue(pending),
  }))
  document.body.innerHTML = '<div id="root"></div>'
  // Observe the actual render event, not a 1s module-loader/CPU race.
  // The existing suite timeout remains the fail-closed deadline.
  let rendered!:()=>void
  const firstRender = new Promise<void>(resolve => {rendered=resolve})
  root.render.mockImplementationOnce(rendered)
  const loading = import('../src/main')
  try {
    await firstRender
    expect(root.render).toHaveBeenCalledTimes(1)
  } finally {
    finish()
    await loading
    vi.doUnmock('../src/android')
  }
})
