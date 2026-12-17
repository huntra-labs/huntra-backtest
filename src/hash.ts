import { createHash } from "node:crypto";
import type { Bar, Hex } from "./types.ts";

/** SHA-256 of a UTF-8 string, as 0x hex. Same value as viem `sha256(stringToHex(text))`. */
export const sha256 = (text: string): Hex => `0x${createHash("sha256").update(text).digest("hex")}`;

/** The data hash of hourly bars, as in huntra-lighter and the Huntra studio. */
export const dataHash = (bars: Bar[]) => sha256(JSON.stringify(bars.map((b) => [b.t, b.o, b.h, b.l, b.c, b.f])));
