import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

// Prompt text: line breaks, `inline code` and **bold**. Nothing else.
export const Rich = ({ text }: { text: string }) => (
    <>
        {text.split('\n').map((line, i) => (
            <span key={i} className="lr-line">
                {line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((part, j) => {
                    if (part.startsWith('`') && part.endsWith('`'))
                        return <code key={j}>{part.slice(1, -1)}</code>;
                    if (part.startsWith('**') && part.endsWith('**'))
                        return <strong key={j}>{part.slice(2, -2)}</strong>;
                    return <span key={j}>{part}</span>;
                })}
            </span>
        ))}
    </>
);

// A colored code block, like the blog's posts.
export const Code = ({ code, language = 'python' }: { code: string; language?: string }) => (
    <SyntaxHighlighter
        language={language}
        style={vscDarkPlus}
        wrapLongLines={true}
        customStyle={{
            margin: 0,
            padding: '12px 14px',
            borderRadius: 10,
            fontSize: '0.85rem',
            lineHeight: 1.5,
        }}
    >
        {code}
    </SyntaxHighlighter>
);
