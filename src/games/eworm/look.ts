import type { WorldId } from './arena'

export const wormWorlds = {
  meadow: {
    name: '晴日草坪',
    sky: '#d7ecd5',
    grass: '#8bb879',
    marks: '#a7c88d',
    edge: '#d8bd83',
    earth: '#6c855d',
    detail: '#508a65',
  },
  candy: {
    name: '糖果花园',
    sky: '#f5e0ec',
    grass: '#d9a5c8',
    marks: '#f6c7db',
    edge: '#ffd6af',
    earth: '#aa789f',
    detail: '#96dfd0',
  },
  neon: {
    name: '星夜霓虹',
    sky: '#161a34',
    grass: '#263653',
    marks: '#3d5476',
    edge: '#7ea7fc',
    earth: '#303658',
    detail: '#72e3ca',
  },
} satisfies Record<
  WorldId,
  Record<'name' | 'sky' | 'grass' | 'marks' | 'edge' | 'earth' | 'detail', string>
>

export const wormSkins = {
  moss: { name: '苔芽绿', base: '#7ecb4e', tip: '#e1f99a' },
  peach: { name: '蜜桃粉', base: '#eb8285', tip: '#ffe5a4' },
  lilac: { name: '丁香紫', base: '#a58aff', tip: '#f3cbff' },
} as const
export type WormSkin = keyof typeof wormSkins
