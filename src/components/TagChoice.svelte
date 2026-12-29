<!-- Tags to choose for what is practiced or read. They are loaded when this is shown. -->
<script lang="ts">
  import { allTags, loadTags, withoutDeleted } from '@/stores/tags'
  import ChipSection from './ChipSection.svelte'
  import LoadingBar from './LoadingBar.svelte'
  import Notice from './Notice.svelte'
  import TagChips from './TagChips.svelte'

  interface Props {
    /** Ids. Some may have been deleted since they were chosen. */
    chosen: readonly number[]
    onChange: (chosen: number[]) => void
  }
  let { chosen, onChange }: Props = $props()

  let hasFailed = $state<boolean>(false)

  async function load() {
    hasFailed = false
    hasFailed = !(await loadTags())
  }
  load()
</script>

<div class="animate-rise-in relative">
  {#if allTags.value}
    <ChipSection title="Any of these tags">
      <TagChips
        tags={allTags.value}
        chosen={withoutDeleted(chosen)}
        {onChange}
      />
    </ChipSection>
  {:else if hasFailed}
    <Notice
      text="Your tags could not be loaded."
      action="Try again"
      onAction={load}
    />
  {:else}
    <LoadingBar />
  {/if}
</div>
