import React from 'react';

export interface RichTextSegment {
  text: string;
  color: string | null; // Strict validated hex color (#rrggbb or #rrggbbaa) or null for default
  supLevel: number;
}

const TOKEN_REGEX =
  /(<#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})>|<color=#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})>|<\/color>|<\/#>|<sup>|<\/sup>)/gi;

function expandHexColor(rawHex: string): string | null {
  const h = rawHex.toLowerCase();
  if (/^[0-9a-f]{3}$/.test(h)) {
    return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
  }
  if (/^[0-9a-f]{6}$/.test(h) || /^[0-9a-f]{8}$/.test(h)) {
    return `#${h}`;
  }
  return null;
}

export function parseRichText(input: string): RichTextSegment[] {
  const segments: RichTextSegment[] = [];
  if (!input) return segments;

  let currentColor: string | null = null;
  let supLevel = 0;
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const chunk = input.slice(lastIndex, match.index);
      if (chunk.length > 0) {
        segments.push({ text: chunk, color: currentColor, supLevel });
      }
    }

    const token = match[0].toLowerCase();
    const shortHex = match[2];
    const colorHex = match[3];

    if (shortHex) {
      currentColor = expandHexColor(shortHex);
    } else if (colorHex) {
      currentColor = expandHexColor(colorHex);
    } else if (token === '</color>' || token === '</#>') {
      currentColor = null;
    } else if (token === '<sup>') {
      supLevel = Math.min(4, supLevel + 1);
    } else if (token === '</sup>') {
      supLevel = Math.max(0, supLevel - 1);
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < input.length) {
    const tail = input.slice(lastIndex);
    if (tail.length > 0) {
      segments.push({ text: tail, color: currentColor, supLevel });
    }
  }

  return segments;
}

export function stripRichTags(input: string): string {
  return input.replace(TOKEN_REGEX, '');
}

export function hasSuperscript(segments: RichTextSegment[]): boolean {
  return segments.some((s) => s.supLevel > 0);
}

interface RichNameTextProps {
  text: string;
  defaultColor?: string;
  className?: string;
}

export const RichNameText: React.FC<RichNameTextProps> = ({
  text,
  defaultColor,
  className,
}) => {
  const segments = parseRichText(text);
  const combinedClass = className ? `font-player-name ${className}` : 'font-player-name';

  if (segments.length === 0) {
    return <span className={combinedClass}>{text}</span>;
  }

  return (
    <span className={combinedClass}>
      {segments.map((seg, idx) => {
        const style: React.CSSProperties = {};
        if (seg.color) {
          style.color = seg.color;
          style.WebkitTextFillColor = seg.color;
        } else if (defaultColor) {
          style.color = defaultColor;
          style.WebkitTextFillColor = defaultColor;
        }

        if (seg.supLevel > 0) {
          const scale = Math.max(0.55, Math.pow(0.74, seg.supLevel));
          style.position = 'relative';
          style.top = `${-0.46 * seg.supLevel}em`;
          style.fontSize = `${scale}em`;
          style.lineHeight = 0;
          style.verticalAlign = 'baseline';
        }

        return (
          <span key={idx} style={style}>
            {seg.text}
          </span>
        );
      })}
    </span>
  );
};
