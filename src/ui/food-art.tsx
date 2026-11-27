import type { Product } from '../domain/model'

type FoodKind = 'grain' | 'milk' | 'can' | 'pasta' | 'eggs' | 'oil' | 'rice' | 'apple'

function kindFor(name: string, category?: Product['category']): FoodKind {
  const value = name.toLocaleLowerCase('ru')
  if (value.includes('молок')) return 'milk'
  if (value.includes('макарон')) return 'pasta'
  if (value.includes('яйц')) return 'eggs'
  if (value.includes('масло')) return 'oil'
  if (value.includes('рис')) return 'rice'
  if (value.includes('яблок')) return 'apple'
  if (value.includes('туш') || value.includes('говядин')) return 'can'
  return category === 'dairy' ? 'milk' : 'grain'
}

// Original vector artwork. No brands, external assets or product photos.
function FoodShape({ kind }: { kind: FoodKind }) {
  if (kind === 'milk')
    return (
      <g>
        <path d="m54 25 40-5 18 24-40 7Z" fill="#C5DCE9" />
        <path d="m54 25-10 22 3 89 48 6 0-98Z" fill="#FFFDF8" />
        <path d="m95 44 17 0 3 89-20 9Z" fill="#B4D0DE" />
        <path d="m44 47 51-3v23l-50 5Z" fill="#5C8FA9" />
        <path d="m47 112 48 5v25l-48-6Z" fill="#D9E7ED" />
        <path d="m57 18 34-4 4 10-36 5Z" fill="#709EB5" />
        <path d="M65 83c-17 20-8 31 5 28 12-3 12-15-5-28Z" fill="#7CA5B5" />
        <path d="m55 123 22 2" stroke="#FFFDF8" strokeWidth="4" strokeLinecap="round" />
      </g>
    )
  if (kind === 'apple')
    return (
      <g>
        <path
          d="M76 56c-27-21-55-2-49 29 6 28 24 47 43 34 20 12 43-9 45-39 2-27-22-40-39-24Z"
          fill="#D76D48"
        />
        <path d="M76 56c16-17 35-10 39 5-9 6-24 4-39-5Z" fill="#C35B38" />
        <path d="M74 57c-6-15-2-27 4-35" stroke="#75432C" strokeWidth="6" strokeLinecap="round" />
        <path d="M80 40c1-21 22-29 38-24-3 18-16 29-38 24Z" fill="#59863F" />
        <ellipse cx="45" cy="76" rx="6" ry="12" transform="rotate(24 45 76)" fill="#EB9A70" />
        <path
          d="M116 78c-18-14-37-1-34 20 4 21 17 34 30 26 14 7 30-6 32-27 1-19-15-28-28-19Z"
          fill="#B9C86B"
        />
        <path d="m114 78 5-15" stroke="#75432C" strokeWidth="4" strokeLinecap="round" />
      </g>
    )
  if (kind === 'eggs')
    return (
      <g>
        <path d="m17 87 96-12 32 22-94 27Z" fill="#C8B79C" />
        <path d="m17 87 5 29 32 23 88-23 3-19-94 27Z" fill="#B5A388" />
        {[
          [43, 73],
          [76, 65],
          [108, 59],
          [66, 91],
          [98, 83],
          [130, 76],
        ].map(([cx, cy], index) => (
          <ellipse
            key={index}
            cx={cx}
            cy={cy}
            rx="15"
            ry="22"
            transform={`rotate(-13 ${cx} ${cy})`}
            fill={index % 2 ? '#F0DCC2' : '#FFF4E4'}
            stroke="#D3BEA2"
            strokeWidth="1.5"
          />
        ))}
        <path d="m51 124 3 15 88-23 3-19Z" fill="#C7B89E" />
        <path d="m69 122 54-15" stroke="#E4DAC4" strokeWidth="4" strokeLinecap="round" />
      </g>
    )
  if (kind === 'oil')
    return (
      <g>
        <path
          d="M64 27h28v25c0 12 19 18 19 37v42c0 9-66 9-66 0V89c0-19 19-25 19-37Z"
          fill="#E6B954"
        />
        <path d="M52 91c12 5 40 5 52 0v32c-17 7-35 7-52 0Z" fill="#F5EDD5" />
        <path d="M64 29h28V16H64Z" fill="#718947" />
        <path
          d="M60 55c-2 20-10 23-10 35"
          fill="none"
          stroke="#F6D88D"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path d="M78 117c-20-17-17-26-12-26 12 0 20 11 12 26Z" fill="#759449" />
        <path d="M78 117c19-18 16-26 11-26-11 0-18 11-11 26Z" fill="#A6B970" />
      </g>
    )
  if (kind === 'can')
    return (
      <g>
        <path d="M38 52h84v69c0 20-84 20-84 0Z" fill="#86965F" />
        <ellipse cx="80" cy="52" rx="42" ry="14" fill="#D5D6C8" />
        <ellipse cx="80" cy="52" rx="33" ry="8" fill="#ADB1A0" />
        <ellipse cx="80" cy="49" rx="9" ry="4" fill="none" stroke="#ECEDE5" strokeWidth="3" />
        <path d="M38 76c22 9 61 9 84 0v36c-24 10-62 10-84 0Z" fill="#EDE9D2" />
        <path
          d="m61 93 13 11 25-22"
          stroke="#637847"
          strokeWidth="5"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M43 124c20 10 53 10 74 0" stroke="#C3C5AD" strokeWidth="3" fill="none" />
      </g>
    )
  const rice = kind === 'rice'
  const pasta = kind === 'pasta'
  return (
    <g>
      <path
        d="m50 23 55 1 13 108c-21 12-57 13-80 0Z"
        fill={pasta ? '#E5A263' : rice ? '#EDE7D7' : '#C8A77F'}
      />
      <path
        d="m105 24 13 108-14 6-6-108Z"
        fill={pasta ? '#CF8A4E' : rice ? '#D8D1BD' : '#B38D61'}
      />
      <path d="m47 24 59 0 0-9-57 0Z" fill={pasta ? '#79905B' : '#718453'} />
      <path d="M48 65h54l4 48c-18 6-41 5-59 0Z" fill={rice ? '#FFFCF4' : '#F3E4C9'} />
      <path d="m56 43 28 0" stroke="#FAF4E7" strokeWidth="4" strokeLinecap="round" />
      {Array.from({ length: 12 }, (_, i) => {
        const x = 55 + (i % 4) * 12,
          y = 78 + Math.floor(i / 4) * 11
        return pasta ? (
          <path
            key={i}
            d={`m${x} ${y} 6 7`}
            stroke="#D4AA57"
            strokeWidth="5"
            strokeLinecap="round"
          />
        ) : (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx={rice ? 2 : 3}
            ry={rice ? 5 : 3}
            transform={`rotate(35 ${x} ${y})`}
            fill={rice ? '#DFCFB2' : '#99784D'}
          />
        )
      })}
    </g>
  )
}

export function FoodArt({
  name = '',
  category,
}: {
  name?: string
  category?: Product['category']
}) {
  return (
    <svg
      className="food-art"
      viewBox="0 0 160 160"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="80" cy="140" rx="48" ry="7" fill="#19391A" opacity=".07" />
      <FoodShape kind={kindFor(name, category)} />
    </svg>
  )
}

export function GroceryScene({ className = '' }: { className?: string }) {
  return (
    <svg
      className={`grocery-scene ${className}`}
      viewBox="0 0 520 430"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="266" cy="375" rx="190" ry="25" fill="#42642C" opacity=".1" />
      <path d="M156 161c-17-137 195-137 178 0" stroke="#7B9664" strokeWidth="14" />
      <g transform="translate(105 57) rotate(-12 80 80) scale(1.2)">
        <FoodShape kind="grain" />
      </g>
      <g transform="translate(249 14) rotate(12 80 80) scale(1.35)">
        <FoodShape kind="milk" />
      </g>
      <g transform="translate(46 139) rotate(-18 80 80) scale(.9)">
        <FoodShape kind="oil" />
      </g>
      <path d="m108 194 279-14-20 180-232 13Z" fill="#B2C78B" />
      <path d="m387 180 42 28-24 152-38 0Z" fill="#91AC6C" />
      <path d="m108 194 279-14 42 28-281 15Z" fill="#D2DDB6" />
      <path
        d="m154 236 201-11M158 255l194-11M161 274l187-11M164 293l180-11M168 312l171-10"
        stroke="#8EA86B"
        strokeWidth="5"
        opacity=".45"
        strokeLinecap="round"
      />
      <path
        d="M245 297c-14-17-34-27-34-43 0-19 25-23 34-5 10-18 35-14 35 5 0 16-21 26-35 43Z"
        fill="#426435"
      />
      <path
        d="M245 252v33m-13-29 13 15 13-16"
        stroke="#EAFBDC"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <g transform="translate(318 243) scale(.95)">
        <FoodShape kind="apple" />
      </g>
      <g transform="translate(28 265) scale(.85)">
        <FoodShape kind="eggs" />
      </g>
    </svg>
  )
}
