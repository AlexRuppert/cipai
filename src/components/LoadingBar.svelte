<!-- Lies over the top edge of its positioned parent, so it never moves the layout. -->
<div
  role="status"
  aria-label="Loading"
  class="pointer-events-none absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden"
>
  <div class="bar h-full w-1/3 rounded-full bg-secondary-500"></div>
</div>

<style>
  /* The delay keeps quick loads from flashing. */
  [role='status'] {
    animation: appear 0.1s 0.15s both;
  }

  .bar {
    animation: slide 1s ease-in-out infinite;
  }

  /* The bar stays still and only fades. */
  @media (prefers-reduced-motion: reduce) {
    .bar {
      width: 100%;
      animation: pulse 1.5s ease-in-out infinite alternate;
    }
  }

  @keyframes pulse {
    from {
      opacity: 0.3;
    }
  }

  @keyframes appear {
    from {
      opacity: 0;
    }
  }

  @keyframes slide {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(300%);
    }
  }
</style>
