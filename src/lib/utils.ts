import { type ClassValue, clsx } from 'clsx'
import { extendTailwindMerge } from 'tailwind-merge'

/**
 * tailwind-merge has to be told about the custom type scale, otherwise it mistakes
 * `text-body` (a size) for a colour and drops the real colour class next to it.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: [
            'caption',
            'footnote',
            'subhead',
            'body',
            'title3',
            'title2',
            'title1',
            'large',
            'display-sm',
            'display',
            'display-lg',
          ],
        },
      ],
      rounded: [{ rounded: ['chip', 'control', 'card', 'sheet'] }],
    },
  },
})

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
