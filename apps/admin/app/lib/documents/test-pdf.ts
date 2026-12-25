import { inflateSync } from 'node:zlib';

type Matrix = [number, number, number, number, number, number];

const multiply = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5]
];

/** For tests: what each page draws, in order. Works on PDFs made by react-pdf, not any PDF. */
export const readPages = (pdf: Buffer): string[] => {
  const source = pdf.toString('latin1');
  const object = (id: string): string => {
    const start = source.search(new RegExp(`(^|\\n)${id} 0 obj`));
    return source.slice(start, source.indexOf('endobj', start));
  };
  const kids = /\/Kids \[([^\]]*)\]/.exec(source)?.[1] ?? '';
  return [...kids.matchAll(/(\d+) 0 R/g)].map(([, page]) => {
    const contents = /\/Contents (\d+) 0 R/.exec(object(page))?.[1] ?? '';
    const body = object(contents);
    const start = body.indexOf('stream\n') + 'stream\n'.length;
    const end = body.lastIndexOf('\nendstream');
    return inflateSync(Buffer.from(body.slice(start, end), 'latin1')).toString('latin1');
  });
};

/** Horizontal lines at least 50 points long, as [left, right, distance from the top]. */
export const horizontalLines = (page: string): [number, number, number][] => {
  const lines = new Map<string, [number, number, number]>();
  const stack: Matrix[] = [];
  let matrix: Matrix = [1, 0, 0, 1, 0, 0];
  let from: [number, number] | null = null;
  const at = (x: string, y: string): [number, number] => {
    const [, , , , left, top] = multiply([1, 0, 0, 1, Number(x), Number(y)], matrix);
    return [Math.round(left * 10) / 10, Math.round((792 - top) * 10) / 10];
  };
  for (const line of page.split('\n')) {
    const parts = line.trim().split(' ');
    const operator = parts.pop();
    if (operator === 'q') stack.push(matrix);
    else if (operator === 'Q') matrix = stack.pop() ?? matrix;
    else if (operator === 'cm') matrix = multiply(parts.map(Number) as Matrix, matrix);
    else if (operator === 'm') from = at(parts[0], parts[1]);
    else if (operator === 'l' && from) {
      const to = at(parts[0], parts[1]);
      if (to[1] === from[1] && Math.abs(to[0] - from[0]) > 50) {
        const found: [number, number, number] = [
          Math.min(from[0], to[0]),
          Math.max(from[0], to[0]),
          to[1]
        ];
        lines.set(found.join(), found);
      }
      from = to;
    }
  }
  return [...lines.values()];
};
