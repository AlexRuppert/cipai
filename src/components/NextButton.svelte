<!-- Goes on after an answer. It keeps its place before, so that nothing moves. -->
<script lang="ts">
  interface Props {
    label: string
    isShown: boolean
    onclick: () => void
  }
  let { label, isShown, onclick }: Props = $props()
</script>

<button
  type="button"
  class={[
    'btn preset-filled-primary-500 h-14 w-full max-w-sm shrink-0 rounded-full text-base',
    !isShown && 'invisible',
  ]}
  {onclick}
>
  {label}
</button>
