"use client";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, GraduationCap, Shield, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase-browser";

type Role = "student" | "admin" | "staff";
const roleInfo: Record<Role, { label: string; icon: typeof GraduationCap; description: string }> = {
  student: { label: "Student", icon: GraduationCap, description: "Report and follow up on campus issues." },
  admin: { label: "Admin", icon: Shield, description: "Review reports and assign campus work." },
  staff: { label: "Staff", icon: Wrench, description: "Manage the tasks assigned to you." },
};

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("student");
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const selected = roleInfo[role];

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (!email.toLowerCase().endsWith("@nitp.ac.in")) { setError("Use your official @nitp.ac.in email address."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    setBusy(true);
    if (supabase) {
      const result = signup ? await supabase.auth.signUp({ email, password, options: { data: { role, full_name: name } } }) : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) { setError(result.error.message); setBusy(false); return; }
      if (signup && !result.data.session) { setError("Account created. Check your NIT Patna email to confirm it, then sign in."); setBusy(false); setSignup(false); return; }
    }
    localStorage.setItem("campusfix-session", JSON.stringify({ role, email, name: name || email.split("@")[0] }));
    router.push("/workspace");
  }

  return <main className="auth-page"><section className="auth-visual"><Link className="wordmark" href="/"><span className="wordmark-mark">C</span><span>CampusFix<small>NIT PATNA</small></span></Link><h1>Good work<br/><em>starts with clarity.</em></h1><p>{selected.description} CampusFix keeps every issue visible, owned, and moving toward a fix.</p><div className="auth-points"><span><CheckCircle2 size={16}/> Official campus email required</span><span><CheckCircle2 size={16}/> Separate workspaces for every role</span><span><CheckCircle2 size={16}/> Progress that everyone can trust</span></div></section><section className="auth-panel"><div className="auth-box"><Link className="auth-back" href="/"><ArrowLeft size={14}/> Back to homepage</Link><h2>{signup ? "Create your account" : "Welcome back"}</h2><p className="auth-subtitle">{signup ? "Choose your role to get started." : "Sign in to your CampusFix workspace."}</p><div className="role-picker">{(Object.keys(roleInfo) as Role[]).map((item) => { const Icon = roleInfo[item].icon; return <button className={`role-option ${role === item ? "active" : ""}`} key={item} onClick={() => setRole(item)} type="button"><Icon size={18}/>{roleInfo[item].label}</button>; })}</div><form onSubmit={submit}>{signup && <label className="form-field"><span>FULL NAME</span><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>}<label className="form-field"><span>NITP.AC.IN EMAIL</span><input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@nitp.ac.in" /></label><label className="form-field"><span>PASSWORD</span><input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" /></label>{error && <div className="form-error">{error}</div>}<button className="button button-primary auth-submit" disabled={busy}>{busy ? "Opening workspace…" : `${signup ? "Create account" : "Sign in"} as ${selected.label.toLowerCase()}`} <ArrowLeft size={15} style={{ transform: "rotate(180deg)" }}/></button></form><div className="domain-note"><Shield size={14}/> Only verified NIT Patna email addresses can access CampusFix.</div><p className="auth-switch">{signup ? "Already have an account?" : "New to CampusFix?"} <button onClick={() => { setSignup(!signup); setError(""); }}>{signup ? "Sign in" : "Create an account"}</button></p></div></section></main>;
}
