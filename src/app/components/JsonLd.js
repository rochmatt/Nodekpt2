/**
 * Renders a JSON-LD <script> for structured data. Server component — never
 * pass user state in here. Accepts a single object or an array (which will be
 * emitted as a @graph for slightly tidier rendering).
 */
export default function JsonLd({ data }) {
  if (!data) return null;
  const payload = Array.isArray(data)
    ? { '@context': 'https://schema.org', '@graph': data }
    : data;
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload).replace(/</g, '\\u003c') }}
    />
  );
}
