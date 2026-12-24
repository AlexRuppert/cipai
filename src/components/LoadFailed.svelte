<!-- Instead of a screen whose code could not be loaded. -->
<script lang="ts">
  import Notice from './Notice.svelte'
</script>

<Notice
  text="This screen could not be loaded."
  action="Try again"
  onAction={() => location.reload()}
/>
