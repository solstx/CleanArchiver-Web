import { useEffect, useState } from 'react'

/** 把一个设置项存在 localStorage 里；存储不可用（隐私模式等）时退化为普通 state */
export function usePersistentState<T extends string | boolean>(key: string, initial: T | (() => T), isValid: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw)
        if (isValid(parsed)) return parsed
      }
    } catch {
      // 忽略，使用默认值
    }
    return typeof initial === 'function' ? initial() : initial
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // 忽略
    }
  }, [key, value])

  return [value, setValue] as const
}

export const oneOf =
  <T extends string>(...options: T[]) =>
  (v: unknown): v is T =>
    typeof v === 'string' && (options as string[]).includes(v)

export const isBoolean = (v: unknown): v is boolean => typeof v === 'boolean'
