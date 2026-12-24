<!-- What luck adds to the bamboo grove. The bird is in Bamboo.svelte, because it sways with
     its stalk. -->
<script lang="ts">
  import {
    GROVE_HEIGHT,
    GROVE_WIDTH,
    type Surprise,
  } from '@/lib/statistics/bamboo'

  interface Props {
    surprises: Surprise[]
  }
  let { surprises }: Props = $props()

  const id = $props.id()
  const viewBox = `0 0 ${GROVE_WIDTH} ${GROVE_HEIGHT}`
  /** Position in percent, seconds for one glow. */
  const FIREFLIES = [
    [13, 72, 3.1],
    [29, 58, 4.3],
    [41, 81, 3.7],
    [57, 66, 4.9],
    [69, 78, 3.4],
    [84, 62, 4.1],
    [92, 80, 5.2],
  ]
</script>

{#if surprises.includes('shootingStar')}
  <span data-surprise="shootingStar" class="shooting-star"></span>
{/if}

{#if surprises.includes('lantern')}
  <svg
    {viewBox}
    class="lantern absolute inset-0 size-full"
    data-surprise="lantern"
  >
    <defs>
      <radialGradient id="{id}-light">
        <stop offset="0" stop-color="#ffb45e" stop-opacity="0.55" />
        <stop offset="1" stop-color="#ff8a4a" stop-opacity="0" />
      </radialGradient>
      <radialGradient id="{id}-paper">
        <stop offset="0" stop-color="#ffd27a" />
        <stop offset="1" stop-color="#d9482f" />
      </radialGradient>
    </defs>
    <path d="M58 0V24" stroke="#8a6f52" />
    <circle cx="58" cy="37" r="32" fill="url(#{id}-light)" />
    <ellipse cx="58" cy="37" rx="13" ry="11" fill="url(#{id}-paper)" />
    <g fill="none" stroke="#a8321f" stroke-width="0.7" opacity="0.7">
      <ellipse cx="58" cy="37" rx="8" ry="11" />
      <path d="M58 26V48" />
    </g>
    <path d="M52 24H64V27H52ZM52 47H64V50H52Z" fill="#6b3a26" />
    <path d="M56 50V60M58 50V62M60 50V60" stroke="#e8a03f" />
  </svg>
{/if}

{#if surprises.includes('panda')}
  <svg {viewBox} class="absolute inset-0 size-full" data-surprise="panda">
    <g transform="translate(246 174)">
      <ellipse cx="0" cy="-12" rx="14" ry="13" fill="#ecebe2" />
      <path d="M-13 -19Q0 -25 13 -19L12 -13Q0 -18 -12 -13Z" fill="#23262f" />
      <g fill="#23262f">
        <circle cx="-9" cy="-37" r="4" />
        <circle cx="9" cy="-37" r="4" />
      </g>
      <ellipse cx="0" cy="-29" rx="12" ry="10.5" fill="#f5f4ec" />
      <g fill="#23262f">
        <ellipse
          cx="-5"
          cy="-29"
          rx="2.8"
          ry="3.5"
          transform="rotate(25 -5 -29)"
        />
        <ellipse
          cx="5"
          cy="-29"
          rx="2.8"
          ry="3.5"
          transform="rotate(-25 5 -29)"
        />
        <ellipse cx="0" cy="-25" rx="1.8" ry="1.2" />
        <ellipse cx="-10" cy="-3" rx="6" ry="4.5" />
        <ellipse cx="10" cy="-3" rx="6" ry="4.5" />
      </g>
      <g fill="#fff">
        <circle cx="-4.5" cy="-29.5" r="0.9" />
        <circle cx="4.5" cy="-29.5" r="0.9" />
      </g>
      <path d="M-14 -7L9 -21" stroke="#96b84b" stroke-width="2.4" />
      <path d="M8 -21Q12 -28 18 -27Q15 -21 8 -21Z" fill="#7cc45a" />
      <g fill="#23262f">
        <ellipse
          cx="-8"
          cy="-12"
          rx="5"
          ry="3.4"
          transform="rotate(20 -8 -12)"
        />
        <ellipse
          cx="6"
          cy="-17"
          rx="5"
          ry="3.4"
          transform="rotate(-20 6 -17)"
        />
      </g>
    </g>
  </svg>
{/if}

{#if surprises.includes('butterfly')}
  <svg
    viewBox="0 0 20 16"
    class="butterfly absolute top-[60%] left-[24%] w-[6%]"
    data-surprise="butterfly"
  >
    <path d="M10 8Q5 -1 1 3Q0 8 10 9Z" fill="#e6b7e8" />
    <path d="M10 8Q15 -1 19 3Q20 8 10 9Z" fill="#d79be0" />
    <path d="M10 9Q3 9 4 13Q7 16 10 9Z" fill="#b98ad6" />
    <path d="M10 9Q17 9 16 13Q13 16 10 9Z" fill="#a878cc" />
    <path
      d="M10 5V13M10 5L8 2M10 5L12 2"
      fill="none"
      stroke="#3b2c4a"
      stroke-linecap="round"
    />
  </svg>
{/if}

{#if surprises.includes('fireflies')}
  {#each FIREFLIES as [x, y, seconds] (x)}
    <span
      class="firefly"
      data-surprise="fireflies"
      style:left="{x}%"
      style:top="{y}%"
      style:animation-duration="{seconds}s"
    ></span>
  {/each}
{/if}

<style>
  .firefly {
    position: absolute;
    width: 0.75rem;
    height: 0.75rem;
    background: radial-gradient(
      #fbffc0 12%,
      rgb(226 240 110 / 0.5) 22%,
      transparent 70%
    );
  }

  .shooting-star {
    position: absolute;
    top: 10%;
    left: 12%;
    width: 18%;
    height: 2px;
    border-radius: 1px;
    background: linear-gradient(to right, transparent, #fff8dc);
    opacity: 0;
    rotate: 16deg;
  }

  .lantern {
    transform-origin: 18% 0;
  }

  @media (prefers-reduced-motion: no-preference) {
    .firefly {
      animation: glow 4s ease-in-out infinite alternate;
    }
    .shooting-star {
      animation: shoot 0.9s ease-in 1.4s;
    }
    .lantern {
      animation: swing 5s ease-in-out infinite alternate;
    }
    .butterfly {
      animation: flutter 6s ease-in-out infinite alternate;
    }
  }

  @keyframes glow {
    from {
      opacity: 0.15;
    }
    to {
      opacity: 1;
      transform: translate(0.4rem, -0.6rem);
    }
  }

  @keyframes shoot {
    30% {
      opacity: 1;
    }
    to {
      opacity: 0;
      transform: translateX(220%);
    }
  }

  @keyframes swing {
    from {
      transform: rotate(-1.5deg);
    }
    to {
      transform: rotate(1.5deg);
    }
  }

  @keyframes flutter {
    50% {
      transform: translate(1rem, -0.7rem) rotate(12deg);
    }
    to {
      transform: translate(2rem, 0.2rem) rotate(-6deg);
    }
  }
</style>
