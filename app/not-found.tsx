import Link from "next/link";

export default function NotFound() {
  return <main className="guard-page"><div className="wordmark"><span className="wordmark-mark">C</span><span>CampusFix<small>NIT PATNA</small></span></div><h1>Page not found</h1><p>The page you requested does not exist.</p><Link href="/" className="button button-primary">Go home</Link></main>;
}
