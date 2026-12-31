import { BoxGeometry, CanvasTexture, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, type Material, type Texture } from 'three';

const FONT = "'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
const PIXELS_PER_UNIT = 220;

export function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * PIXELS_PER_UNIT);
  canvas.height = Math.round(height * PIXELS_PER_UNIT);
  draw(canvas.getContext('2d')!, canvas.width, canvas.height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export interface SignSpec {
  text: string;
  size: [width: number, height: number];
  background: string;
  color: string;
  vertical?: boolean;
  /** 霓虹管：深色底、文字發光並加外框。 */
  neon?: boolean;
  brightness?: number;
}

/** 會發光的招牌，正反兩面都有字。 */
export function sign({ text, size, background, color, vertical, neon, brightness = 1 }: SignSpec): Mesh {
  const [width, height] = size;
  const face = paint(width, height, (c, w, h) => {
    c.fillStyle = background;
    c.fillRect(0, 0, w, h);
    const letters = vertical ? [...text] : [text];
    const cell = h / letters.length;
    let fontSize = Math.min(cell * 0.78, w * 0.78);
    c.font = `800 ${fontSize}px ${FONT}`;
    const widest = Math.max(...letters.map((l) => c.measureText(l).width));
    fontSize *= Math.min(1, (w * 0.88) / widest);
    c.font = `800 ${fontSize}px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (neon) {
      c.strokeStyle = color;
      c.lineWidth = 5;
      c.strokeRect(9, 9, w - 18, h - 18);
      c.shadowColor = color;
      c.shadowBlur = 14;
    }
    c.fillStyle = color;
    letters.forEach((letter, i) => c.fillText(letter, w / 2, cell * (i + 0.5) + fontSize * 0.05));
  });
  const lit = new MeshBasicMaterial({ map: face, color: new Color(brightness, brightness, brightness) });
  const edge: Material = new MeshStandardMaterial({ color: 0x1b2730, roughness: 0.7 });
  return new Mesh(new BoxGeometry(width, height, 0.1), [edge, edge, edge, edge, lit, lit]);
}
