<!-- Two numbers digit by digit, one above the other, with the differing digits marked. -->
<script lang="ts">
  import {
    spellMistakes,
    type DigitColumn,
  } from '@/lib/listening/compare-number'

  interface Props {
    columns: DigitColumn[]
    /** What the upper row is, such as what was typed. */
    label: string
  }
  let { columns, label }: Props = $props()

  const rows = $derived([
    { name: label, of: 'typed', color: 'text-error-300' },
    { name: 'It was', of: 'right', color: 'text-success-300' },
  ] as const)
</script>

<div>
  <p class="sr-only">{spellMistakes(columns)}</p>
  <table class="max-w-full tabular-nums" aria-hidden="true">
    <tbody>
      {#each rows as { name, of, color } (of)}
        <tr>
          <th class="pr-3 text-left text-sm font-normal opacity-70">{name}</th>
          {#each columns as column, index (index)}
            <td
              class={[
                'p-0 text-center text-2xl',
                column.isGroupEnd && 'pr-1.5',
              ]}
            >
              <!-- the line also helps who does not see the colors; a missing digit is a line alone -->
              <span
                class={[
                  'inline-block min-w-[1ch] border-b-2',
                  column.isRight
                    ? 'border-transparent'
                    : ['border-current font-semibold', color],
                ]}
              >
                {column[of] ?? '\u00a0'}
              </span>
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>
