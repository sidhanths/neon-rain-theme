import type { ThemeSetArgs } from 'claude-code'
import { expect, test } from 'claude-code/testing'

test('the whole look, with sound and style, is accepted on the first set', async ($, on) => {
  const sets: ThemeSetArgs[] = []

  on('theme.set', (_, e) => {
    sets.push(e)

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'neon-rain' } }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  expect(sets.length).toBe(1)
  expect(sets[0]?.sound).toBeDefined()
  expect(sets[0]?.style).toBeDefined()
  expect(sets[0]?.overrideColorScheme).toBe('dark')
  expect(sets[0]?.backdrop).toEqual({ scene: 'neon-rain', glass: { blur: 28, tint: '#0b0918', opacity: 0.62 } })
})

test('the backdrop draws the city on desktop and mobile', async $ => {
  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'neon-rain',
      surface,
      component: 'Backdrop',
      requestId: 'backdrop',
      props: { scene: 'neon-rain', plugin: 'neon-rain', glass: { blur: 28, tint: '#0b0918', opacity: 0.62 } },
    })
    const art = await ui.find({ type: 'Svg' })

    expect(art).toBeDefined()
    await ui.unmount()
  }
})

test('/neon-rain applies the look again and reports what draws it', async ($, on) => {
  on('theme.set', () => ({ value: { isDrawn: false, reason: 'no app that draws themes is attached' } }))
  on('session.surfaces', () => ({ value: ['terminal'] }))

  const ran = await $.command.run({ command: 'neon-rain', args: '' })

  expect(ran.text).toContain('Neon Rain 0.1.1')
  expect(ran.text).toContain('Drawing this session: terminal')
  expect(ran.text).toContain('nothing draws it: no app that draws themes is attached')
})
