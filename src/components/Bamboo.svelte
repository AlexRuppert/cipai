<!-- A moonlit bamboo grove that grows with the words the user has known. Decoration: the text
     next to it says the same. -->
<script lang="ts">
  import {
    drawSurprises,
    GROVE_HEIGHT,
    GROVE_WIDTH,
    layOutGrove,
  } from '@/lib/statistics/bamboo'
  import { moonLight, moonPath, moonPhase } from '@/lib/statistics/moon'
  import { untrack } from 'svelte'
  import BambooSurprises from './BambooSurprises.svelte'

  interface Props {
    words: number
  }
  let { words }: Props = $props()

  const id = $props.id()
  const viewBox = `0 0 ${GROVE_WIDTH} ${GROVE_HEIGHT}`
  const STARS = [
    [24, 22, 0.8],
    [58, 44, 0.6],
    [92, 14, 0.9],
    [128, 34, 0.5],
    [163, 12, 0.7],
    [196, 40, 0.6],
    [214, 17, 0.9],
    [300, 62, 0.7],
    [306, 14, 0.5],
    [14, 68, 0.5],
  ]
  const MOON_RADIUS = 17
  const TUFTS = [12, 47, 78, 131, 158, 203, 236, 284, 307]

  const grove = $derived(layOutGrove(words))
  const firstStalk = $derived(grove.at(-1)?.stalks[0])
  // Once per opening of the screen, so nothing appears or vanishes while looking at it.
  const surprises = untrack(() => drawSurprises(words))

  const moon = moonPhase(new Date())
  const light = moonLight(moon)
  const litMoon = moonPath(moon, MOON_RADIUS)

  const tuft = (x: number) =>
    `M${x - 3} 173Q${x - 4} 168 ${x - 7} 165Q${x - 2} 167 ${x - 1} 171` +
    `Q${x - 1} 165 ${x + 1} 161Q${x + 2} 166 ${x + 1} 171Q${x + 3} 167 ${x + 7} 166Q${x + 4} 169 ${x + 3} 173Z`
</script>

<div
  class="animate-rise-in relative isolate aspect-[320/180] w-full overflow-hidden rounded-xl"
  aria-hidden="true"
>
  <svg {viewBox} class="absolute inset-0 size-full">
    <defs>
      <linearGradient id="{id}-sky" x2="0" y2="1">
        <stop offset="0" stop-color="#1a1838" />
        <stop offset="0.55" stop-color="#233a58" />
        <stop offset="1" stop-color="#2f6468" />
      </linearGradient>
      <radialGradient id="{id}-glow">
        <stop offset="0.2" stop-color="#fdf1c7" stop-opacity="0.5" />
        <stop offset="0.5" stop-color="#e9dcc0" stop-opacity="0.14" />
        <stop offset="1" stop-color="#e9dcc0" stop-opacity="0" />
      </radialGradient>
      <linearGradient id="{id}-far" x2="0" y2="1">
        <stop offset="0" stop-color="#3a5674" />
        <stop offset="1" stop-color="#5f8f98" stop-opacity="0.5" />
      </linearGradient>
      <linearGradient id="{id}-near" x2="0" y2="1">
        <stop offset="0" stop-color="#274a5c" />
        <stop offset="1" stop-color="#4b7f82" stop-opacity="0.7" />
      </linearGradient>
      <linearGradient id="{id}-ground" x2="0" y2="1">
        <stop offset="0" stop-color="#24514b" />
        <stop offset="1" stop-color="#14302f" />
      </linearGradient>
      <clipPath id="{id}-lit"><path d={litMoon} /></clipPath>
    </defs>
    <rect width={GROVE_WIDTH} height={GROVE_HEIGHT} fill="url(#{id}-sky)" />
    {#each STARS as [cx, cy, opacity] (cx)}
      <circle {cx} {cy} r="0.9" fill="#f4efdc" {opacity} />
    {/each}
    <g transform="translate(256 40)" data-moon={moon.toFixed(2)}>
      <circle r="52" fill="url(#{id}-glow)" opacity={0.15 + 0.85 * light} />
      <circle r={MOON_RADIUS} fill="#34406a" />
      <path d={litMoon} fill="#fbf0cd" />
      <g fill="#e6d6a9" opacity="0.6" clip-path="url(#{id}-lit)">
        <circle cx="-6" cy="-5" r="3.6" />
        <circle cx="6" cy="4" r="2.6" />
        <circle cx="-3" cy="8" r="1.7" />
      </g>
    </g>
    <path
      d="M0 118Q34 88 72 106Q112 74 158 104Q204 84 240 108Q284 90 320 112V180H0Z"
      fill="url(#{id}-far)"
      opacity="0.7"
    />
    <path
      d="M0 138Q52 116 104 134Q160 112 214 136Q270 118 320 134V180H0Z"
      fill="url(#{id}-near)"
    />
    <path d="M0 156Q80 150 160 155T320 153V180H0Z" fill="url(#{id}-ground)" />
  </svg>

  {#each grove as { name, ground, ringColor, stalks } (name)}
    <svg
      {viewBox}
      class={['depth absolute inset-0 size-full', name]}
      style:transform-origin="50% {(ground / GROVE_HEIGHT) * 100}%"
    >
      {#each stalks as stalk (stalk.index)}
        <g data-segments={stalk.segments}>
          <path d={stalk.leaves[0]} fill={stalk.leafColors[0]} />
          {#if stalk.shoot}
            <path d={stalk.shoot} fill="#c9dc84" />
          {/if}
          <path d={stalk.body} fill={stalk.color} />
          <path
            d={stalk.shine}
            stroke="#f2f7cf"
            stroke-width="0.9"
            stroke-linecap="round"
            opacity="0.4"
          />
          <path d={stalk.rings} stroke={ringColor} stroke-width="0.9" />
          <path d={stalk.leaves[1]} fill={stalk.leafColors[1]} />
        </g>
      {/each}
      {#if name === 'front' && firstStalk && surprises.includes('bird')}
        {const [x, y] = $derived(firstStalk.top)}
        <g data-surprise="bird" transform="translate({x} {y})">
          <path d="M-6 -5L-16 -1L-14 -4L-7 -8Z" fill="#3c5a86" />
          <path
            d="M-8 -5Q-7 -12 0 -13Q2 -18 6.5 -17Q11 -16 10 -11Q9 -1 0 0Q-6 0 -8 -5Z"
            fill="#6f9fd0"
          />
          <path d="M1 -1Q9 -2 9.5 -10Q4 -9 1 -1Z" fill="#f0a56b" />
          <path d="M-9 -4Q-5 -11 2 -9Q1 -3 -9 -4Z" fill="#456fa6" />
          <path d="M10 -14.5L14 -13L10 -12Z" fill="#f3c35b" />
          <circle cx="7" cy="-14" r="1" fill="#16202e" />
        </g>
      {/if}
      {#if name === 'front' && stalks.length === 0}
        <g data-shoot>
          <path d="M160 168Q168 156 177 157Q172 166 160 168Z" fill="#7cc45a" />
          <path d="M160 168Q153 158 145 160Q149 167 160 168Z" fill="#4b8a33" />
          <path d="M156 171Q156 158 160 149Q164 158 164 171Z" fill="#b4d455" />
        </g>
      {/if}
    </svg>
  {/each}

  <svg {viewBox} class="absolute inset-0 size-full">
    <path d="M0 171Q70 166 150 170T320 168V180H0Z" fill="#122a2a" />
    <g fill="#4a6468">
      <path d="M96 174Q97 167 104 167Q112 167 113 174Z" />
      <path d="M110 174Q111 170 115 170Q120 170 120 174Z" fill="#364e54" />
      <path d="M262 173Q264 168 269 168Q275 168 276 173Z" />
    </g>
    {#each TUFTS as x, i (x)}
      <path d={tuft(x)} fill={i % 2 ? '#2f6b4a' : '#255a4b'} />
    {/each}
  </svg>

  <BambooSurprises {surprises} />
</div>

<style>
  /* Only whole layers move: Safari would draw hundreds of single moving shapes again
     for every frame. */
  @media (prefers-reduced-motion: no-preference) {
    .depth {
      animation:
        grow 0.6s ease-out backwards,
        sway 9s ease-in-out infinite alternate;
    }
    .far {
      animation-delay:
        0s,
        -6s;
    }
    .back {
      animation-duration: 0.6s, 11s;
    }
    .middle {
      animation-delay:
        0.12s,
        -4s;
    }
    .front {
      animation-duration: 0.6s, 7s;
      animation-delay:
        0.24s,
        -2s;
    }
  }

  @keyframes grow {
    from {
      scale: 1 0;
    }
  }

  @keyframes sway {
    from {
      transform: skewX(-0.7deg);
    }
    to {
      transform: skewX(0.7deg);
    }
  }
</style>
