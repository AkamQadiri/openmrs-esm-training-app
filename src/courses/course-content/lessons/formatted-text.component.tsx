import React from 'react';

/*
 * In order: a backslash before a character it would otherwise start formatting with, `code`, **bold**, *italic* and
 * [text](address). Bold and italic need text right inside their asterisks, so "2 * 3 * 4" stays as written.
 */
const inlinePattern =
  /\\([\\`*[\]])|`([^`]+)`|\*\*(?=\S)(.+?)(?<=\S)\*\*|\*(?=[^\s*])(.+?)(?<=[^\s*])\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Only addresses that open a page or an email, so that a lesson cannot run script through a javascript: link. */
function isSafeUrl(address: string) {
  try {
    return ['http:', 'https:', 'mailto:'].includes(new URL(address).protocol);
  } catch {
    return false;
  }
}

function format(text: string): Array<React.ReactNode> {
  const nodes: Array<React.ReactNode> = [];
  let end = 0;
  for (const match of text.matchAll(inlinePattern)) {
    const [whole, escaped, code, bold, italic, linkText, address] = match;
    if (match.index > end) {
      nodes.push(text.slice(end, match.index));
    }
    const key = nodes.length;
    if (escaped) {
      nodes.push(escaped);
    } else if (code) {
      nodes.push(<code key={key}>{code}</code>);
    } else if (bold) {
      nodes.push(<strong key={key}>{format(bold)}</strong>);
    } else if (italic) {
      nodes.push(<em key={key}>{format(italic)}</em>);
    } else if (isSafeUrl(address)) {
      nodes.push(
        <a key={key} href={address} target="_blank" rel="noopener noreferrer">
          {format(linkText)}
        </a>,
      );
    } else {
      nodes.push(whole);
    }
    end = match.index + whole.length;
  }
  if (end < text.length) {
    nodes.push(text.slice(end));
  }
  return nodes;
}

/** Text of a lesson with **bold**, *italic*, `code` and [links](https://example.org) shown as such. */
const FormattedText: React.FC<{ text: string }> = ({ text }) => <>{format(text)}</>;

export default FormattedText;
