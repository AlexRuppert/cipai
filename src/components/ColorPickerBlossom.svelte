<script lang="ts">
  import { type CustomElement } from '@/lib/svelte.svelte'
  import {
    BlossomColorPicker,
    type BlossomColorPickerValue,
    type BlossomColorPickerColor,
  } from '@dayflow/blossom-color-picker-svelte'
  import { hexToHsl } from '@dayflow/blossom-color-picker-svelte'

  interface Props extends CustomElement {
    value: string
    colors?: string[]
    coreSize?: number
  }

  let { value = $bindable(), colors, coreSize = 32, ...rest }: Props = $props()

  let _color = $state<BlossomColorPickerValue>({
    hue: 330,
    saturation: 70,
    alpha: 100,
    layer: 'outer',
  })

  function handleChange(newColor: BlossomColorPickerColor) {
    _color = newColor
    value = newColor.hex
  }

  $effect(() => {
    if (value) {
      const { h, s, l } = hexToHsl(value)
      _color = {
        hue: h,
        saturation: s,
        lightness: l,
        alpha: 100,
        layer: 'outer',
      }
    }
  })
</script>

<BlossomColorPicker
  value={_color}
  {colors}
  onchange={handleChange}
  animationDuration={200}
  showAlphaSlider={false}
  {coreSize}
  petalSize={coreSize * 1.25}
  {...rest}
/>

<style>
  :global(div:has(> .bcp-root)) {
    display: grid;
    place-content: center;
  }
</style>
