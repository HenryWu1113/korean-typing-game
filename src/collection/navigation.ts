/** 以方向鍵在卡片間移動。卡片寬度不一，因此依實際位置判斷上下。 */
export type Box = Pick<DOMRect, 'left' | 'top' | 'width'>;

/** 按下 code 後該移到第幾張；不是移動鍵時回傳 null。 */
export function neighbour(boxes: readonly Box[], from: number, code: string): number | null {
  const last = boxes.length - 1;
  switch (code) {
    case 'ArrowLeft':
      return Math.max(0, from - 1);
    case 'ArrowRight':
      return Math.min(last, from + 1);
    case 'ArrowUp':
      return nextRow(boxes, from, -1);
    case 'ArrowDown':
      return nextRow(boxes, from, 1);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return null;
  }
}

function nextRow(boxes: readonly Box[], from: number, direction: 1 | -1): number {
  const start = boxes[from]!;
  const centre = ({ left, width }: Box) => left + width / 2;
  const away = ({ top }: Box) => (top - start.top) * direction;
  const beyond = boxes.map((box, index) => ({ box, index })).filter(({ box }) => away(box) > 1);
  const nearest = Math.min(...beyond.map(({ box }) => away(box)));
  const row = beyond.filter(({ box }) => away(box) - nearest <= 1);
  const offset = ({ box }: { box: Box }) => Math.abs(centre(box) - centre(start));
  return row.sort((a, b) => offset(a) - offset(b))[0]?.index ?? from;
}
