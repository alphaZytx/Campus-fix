"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="guard-page" role="alert"><h1>We couldn’t load this page</h1><p>Check your connection and try again.</p><button className="button button-primary" onClick={reset}>Try again</button></main>;
}
