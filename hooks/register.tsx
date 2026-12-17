import type { EngineInterface, Register, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './scene.js'

const SCENE_NAME = 'neon-rain'

// A night city in the rain: violet-black surfaces, cyan as the accent,
// magenta for the person's side of the conversation.
const { theme, problems } = makeColors({
  label: 'Neon Rain',
  only: 'dark',
  roles: { accent: '#22e4f0', danger: '#ff4d6d', success: '#3df5a0', warning: '#ffb547', pro: '#ff3ec9' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#0a0814',
        'surface-1': '#100d1e',
        'surface-2': '#151227',
        'surface-3': '#1b1730',
        'text-primary': '#eeedff',
        'text-secondary': '#c6c2e6',
        'text-muted': '#9e98c6',
      },
    },
    git: {
      added: '#3df5a0',
      removed: '#ff4d6d',
      modified: '#ffb547',
      merged: '#c99cff',
    },
  },
})

// Message colors the app uses where no style draws, such as an older build.
const dark = theme.inputs.dark

if (dark !== undefined) {
  dark['bg-user-message'] = '#1c1030'
  dark['text-user-message'] = '#f6ecff'
}

// Dark frosted glass: the app blurs the city behind its panels and tints them
// violet-black, and each message sits on a nearly solid dark card with a
// faint neon edge, so the words stay readable over any part of the scene.
const STYLE: ThemeStyle = {
  Text: { letterSpacing: 0.1 },
  Heading: { fontFamily: ['mono'], color: '#7af6ff', fontWeight: 'semibold', letterSpacing: 1.5 },
  UserMessage: {
    color: '#f6ecff',
    backgroundColor: '#1a0e2cf0',
    fill: { gradient: { angle: 135, stops: ['#2a1040f0', '#151030f0'] } },
    borderColor: '#ff3ec966',
    borderWidth: 1,
    radius: [16, 16, 4, 16],
    paddingX: 16,
    paddingY: 12,
    shadow: { y: 4, blur: 22, color: '#ff3ec933' },
  },
  AssistantMessage: {
    color: '#e6e3fb',
    backgroundColor: '#0e0c1ceb',
    borderColor: '#5ff3ff33',
    borderWidth: 1,
    radius: 14,
    padding: 16,
    shadow: { y: 6, blur: 26, color: '#00e5ff1f' },
  },
  ToolUse: {
    color: '#9fefff',
    fontFamily: ['code'],
    backgroundColor: '#0a1420eb',
    borderColor: '#2de2e633',
    radius: 8,
    paddingX: 10,
    paddingY: 4,
  },
}

// Rain on glass and a low city hum, with soft synth blips for the cues.
const SOUND: ThemeSound = {
  ambience: {
    reverb: 0.35,
    layers: [
      { wave: 'pink', drone: true, gain: 0.2, filter: { type: 'lowpass', hz: 2400 } },
      { wave: 'crackle', drone: true, gain: 0.12, filter: { type: 'highpass', hz: 1500 } },
      { wave: 'brown', drone: true, gain: 0.12, filter: { type: 'lowpass', hz: 180 }, tremolo: { hz: 0.05, depth: 0.5 } },
      {
        wave: 'saw',
        notes: ['C2', 'G2', 'Eb3'],
        drone: true,
        gain: 0.06,
        filter: { type: 'lowpass', hz: 260, to: 520 },
        tremolo: { hz: 0.08, depth: 0.35 },
      },
      {
        wave: 'bell',
        notes: ['G4', 'Bb4', 'C5', 'Eb5', 'F5'],
        scatter: 0.05,
        gain: 0.07,
        attack: 0.02,
        release: 2.5,
        pan: 0.3,
        filter: { type: 'lowpass', hz: 2000 },
      },
    ],
  },
  cues: {
    send: { layers: [{ wave: 'triangle', notes: ['C5', 'G5'], step: 0.06, gain: 0.22, attack: 0.004, release: 0.18 }] },
    tool: { layers: [{ wave: 'sine', notes: ['Eb6'], gain: 0.07, attack: 0.002, release: 0.06 }] },
    done: { reverb: 0.3, layers: [{ wave: 'bell', notes: ['Eb5', 'G5', 'C6'], step: 0.09, gain: 0.2, release: 0.9 }] },
    ask: { layers: [{ wave: 'triangle', notes: ['G5', 'D5'], step: 0.12, gain: 0.2, release: 0.25 }] },
    error: {
      layers: [
        { wave: 'saw', notes: ['E2'], glide: -5, gain: 0.16, attack: 0.01, release: 0.5, filter: { type: 'lowpass', hz: 600 } },
      ],
    },
    compact: { layers: [{ wave: 'pink', gain: 0.16, attack: 0.05, release: 0.8, filter: { type: 'bandpass', hz: 400, to: 3000 } }] },
    click: { layers: [{ wave: 'bell', notes: ['C5', 'Eb5', 'F5', 'G5', 'Bb5', 'C6'], gain: 0.16, release: 0.7 }] },
  },
}

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: SCENE_NAME, glass: { blur: 28, tint: '#0b0918', opacity: 0.62 } },
}

const VERSION = '0.1.1'
const LEVELS = ['the full look', 'the look without sound', 'the colors and backdrop only']

// Sets the look and says what came of it. A build that doesn't take sound or
// style refuses the whole set, so fall back one attribute at a time.
async function applyTheme($: EngineInterface): Promise<string> {
  const attempts: ThemeSetArgs[] = [{ ...BASE, style: STYLE, sound: SOUND }, { ...BASE, style: STYLE }, BASE]
  const refused: string[] = []

  for (const [index, look] of attempts.entries()) {
    try {
      const set = await $.theme.set(look)
      const level = LEVELS[index] ?? 'the look'
      const before = refused.length > 0 ? ` (refused first: ${refused.join(' | ')})` : ''

      if (!set.isDrawn) {
        $.ui.status(`Neon Rain: ${set.reason}`)

        return `Set ${level}, but nothing draws it: ${set.reason}${before}`
      }
      $.ui.status(undefined)

      return `Set ${level}, and an app that draws themes is attached${before}.`
    } catch (error) {
      refused.push(String(error))
      $.ui.log(`neon-rain: ${String(error)}`)
    }
  }

  return `Every version of the look was refused: ${refused.join(' | ')}`
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    await $.command.register({
      name: 'neon-rain',
      description: 'Apply the Neon Rain theme again and show whether the app is drawing it',
    })
    await applyTheme($)

    return next(e)
  })

  on('command.run', { command: 'neon-rain' }, async $ => {
    const surfaces = await $.session.surfaces()
    const report = await applyTheme($)

    return {
      text: [
        `Neon Rain ${VERSION}`,
        `Drawing this session: ${surfaces.length > 0 ? surfaces.join(', ') : 'nothing attached'}`,
        report,
      ].join('\n'),
      isTextDisplayOnly: true,
    }
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE_NAME) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE} alt="A rainy cyberpunk city skyline at night, with neon signs and sweeping searchlights" isInteractive />
  })
}
