import '@testing-library/jest-dom/vitest'
import {readFileSync} from 'node:fs'
import {webcrypto} from 'node:crypto'
import {initializeEphemeris} from '../src/astro/precision/load'
const bytes=readFileSync('public/ephemeris/de440s.bsp')
if(!globalThis.crypto?.subtle)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true})
await initializeEphemeris(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength) as ArrayBuffer)
