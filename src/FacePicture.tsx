import { faceArtwork } from "../shared/face-art";

/** The same 128 × 64 pixels used by the OLED, rendered without font substitution. */
export function FacePicture({ emotion }: { emotion: string }) {
  const path = faceArtwork[emotion as keyof typeof faceArtwork] ?? faceArtwork.happy;
  return <svg className="face-picture" viewBox="0 0 128 64" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
    <rect width="128" height="64" fill="#000" />
    <path d={path} fill="#fff" />
  </svg>;
}
