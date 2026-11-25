import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { emotions, newProgram, validateProgram } from "../shared/model";
import { faceArtwork } from "../shared/face-art";

it("uses exactly the same pixels in browser artwork and firmware for every supported emotion", () => {
  const header = readFileSync(new URL("../firmware/sesame-jr-firmware/face-bitmaps.h", import.meta.url), "utf8");
  for (const emotion of emotions) {
    const match = header.match(new RegExp(`const unsigned char epd_bitmap_${emotion}\\s*\\[\\]\\s*PROGMEM\\s*=\\s*\\{([^}]+)\\}`));
    expect(match, emotion).not.toBeNull();
    const bitmap = match![1].match(/0x[0-9a-f]{2}/g)!.map(Number);
    expect(bitmap).toHaveLength(1024);
    const browser = new Array(1024).fill(0);
    for (const segment of faceArtwork[emotion].matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
      const [x,y,width] = segment.slice(1).map(Number);
      for (let dx=0; dx<width; dx++) browser[y*16+Math.floor((x+dx)/8)] |= 128>>((x+dx)%8);
    }
    expect(browser, emotion).toEqual(bitmap);
  }
});

it("keeps Sad and Angry byte-for-byte and accepts Asleep as a choice within the face block", () => {
  const originals = JSON.parse(readFileSync(new URL("../design/faces/originals.json", import.meta.url), "utf8"));
  const packed = JSON.parse(readFileSync(new URL("../design/faces/packed.json", import.meta.url), "utf8"));
  expect(packed.sad).toEqual(originals.sad);
  expect(packed.angry).toEqual(originals.angry);
  expect(new Set(emotions.map(e=>faceArtwork[e])).size).toBe(10);
  expect(validateProgram({ ...newProgram(), blocks: [{id:crypto.randomUUID(), type:"face.set", params:{emotion:"asleep"}}] }).issues).toEqual([]);
});
