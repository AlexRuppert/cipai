<script lang="ts" module>
  import { createToaster } from '@skeletonlabs/skeleton-svelte'

  const EDGE = '1rem'

  export const toaster = createToaster({
    offsets: {
      top: EDGE,
      left: EDGE,
      right: EDGE,
      // set by keepToastsAbove in toast-room.ts
      bottom: `var(--toast-bottom, ${EDGE})`,
    },
  })
</script>
