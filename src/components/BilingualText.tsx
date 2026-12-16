const MALAYALAM_RUN_RE =
  /([\u0D00-\u0D7F](?:[\u0D00-\u0D7F\u200C\u200D ]*[\u0D00-\u0D7F\u200C\u200D])?)/g;
const HAS_MALAYALAM_RE = /[\u0D00-\u0D7F]/;

/**
 * Renders mixed English and Malayalam text with explicit lang="ml" (16px+)
 * for Malayalam runs and lang="en" for Latin/English runs.
 */
export function BilingualText({ text }: { text: string }) {
  if (!HAS_MALAYALAM_RE.test(text)) {
    return <span lang="en">{text}</span>;
  }

  const parts = text.split(MALAYALAM_RUN_RE);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (HAS_MALAYALAM_RE.test(part)) {
          return (
            <span key={idx} lang="ml" className="text-ml-body">
              {part}
            </span>
          );
        }
        return (
          <span key={idx} lang="en">
            {part}
          </span>
        );
      })}
    </>
  );
}

