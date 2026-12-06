"use client";

import Link from "next/link";
import { Camera, CheckCircle2, ClipboardList, LogOut, Plus, Send, Shield, UserRound, Wrench } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase-browser";

type Role = "student" | "admin" | "staff";
type Complaint = { id: string; dbId?: string; title: string; hostel: string; description: string; status: string; assigned?: string; created: string; imagePath?: string };
type Session = { role: Role; email: string; name: string };

const demoComplaints: Complaint[] = [
  { id: "CF-1048", title: "Water cooler not working", hostel: "Ashoka Hostel", description: "The cooler on the second floor has stopped cooling and is leaking near the socket.", status: "Pending review", created: "Today, 9:14 AM" },
  { id: "CF-1042", title: "Corridor light fused", hostel: "Rajendra Hostel", description: "The light outside room 214 has been out for two nights.", status: "In progress", assigned: "Rakesh Kumar", created: "Yesterday" },
  { id: "CF-1036", title: "Door latch needs repair", hostel: "Gandhi Hostel", description: "The common room door latch is loose.", status: "Resolved", assigned: "Amit Singh", created: "12 Jun 2026" },
];

function Header({ role, email, onLogout }: { role: Role; email: string; onLogout: () => void }) {
  const Icon = role === "student" ? UserRound : role === "admin" ? Shield : Wrench;
  return <nav className="workspace-nav"><Link className="wordmark" href="/"><span className="wordmark-mark">C</span><span>CampusFix<small>NIT PATNA</small></span></Link><div className="user-pill"><span className="avatar"><Icon size={15}/></span><span>{email}</span><button className="logout" onClick={onLogout}><LogOut size={14}/></button></div></nav>;
}

function Status({ value }: { value: string }) { return <span className={`badge ${value === "Resolved" || value === "Completed" ? "done" : ""}`}>{value}</span>; }

function formatStatus(value: string) {
  return value === "pending" ? "Pending review" : value === "assigned" ? "Assigned" : value === "in_progress" ? "In progress" : value === "resolved" ? "Resolved" : value;
}

function mapComplaint(row: Record<string, unknown>): Complaint {
  return { id: String(row.id).slice(0, 8).toUpperCase(), dbId: String(row.id), title: String(row.title), hostel: String(row.hostel_name), description: String(row.description), status: formatStatus(String(row.status)), created: new Date(String(row.created_at)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), imagePath: row.image_path ? String(row.image_path) : undefined };
}

export default function Workspace() {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [hostel, setHostel] = useState("Ashoka Hostel");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [assignEmail, setAssignEmail] = useState("");
  const role = session?.role ?? "student";

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      if (!supabase) {
        const raw = localStorage.getItem("campusfix-session");
        if (active) {
          setComplaints(demoComplaints);
          setSession(raw ? JSON.parse(raw) as Session : null);
          setReady(true);
        }
        return;
      }
      const auth = await supabase.auth.getSession();
      if (!active) return;
      if (auth.error || !auth.data.session?.user) {
        setError(auth.error?.message || "Please sign in to open your workspace.");
        setReady(true);
        return;
      }
      const profile = await supabase.from("profiles").select("full_name,role,email").eq("id", auth.data.session.user.id).maybeSingle();
      if (!active) return;
      if (profile.error || !profile.data) {
        setError(profile.error?.message || "Your CampusFix profile is missing. Run the Supabase schema, then sign in again.");
        setReady(true);
        return;
      }
      setSession({ role: profile.data.role as Role, email: profile.data.email, name: profile.data.full_name });
      setReady(true);
    }
    void bootstrap().catch((cause: unknown) => {
      if (active) { setError(cause instanceof Error ? cause.message : "Unable to open your workspace."); setReady(true); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!session || !supabase) return;
    const client = supabase;
    let cancelled = false;
    async function loadComplaints() {
      setLoading(true);
      const { data, error: queryError } = await client.from("complaints").select("*").order("created_at", { ascending: false });
      if (!cancelled) {
        if (queryError) { setComplaints([]); setError(queryError.message); }
        else setComplaints((data ?? []).map((row) => mapComplaint(row as Record<string, unknown>)));
        setLoading(false);
      }
    }
    void loadComplaints();
    return () => { cancelled = true; };
  }, [session]);

  async function addComplaint(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (!supabase) { setComplaints([{ id: `CF-${1050 + complaints.length}`, title, hostel, description, status: "Pending review", created: "Just now" }, ...complaints]); setShowForm(false); setNotice("Demo complaint submitted."); return; }
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) { setError("Your Supabase session has expired. Please sign in again."); return; }
    setLoading(true);
    let imagePath: string | null = null;
    if (imageFile) {
      imagePath = `${userData.user.id}/${crypto.randomUUID()}-${imageFile.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
      const upload = await supabase.storage.from("complaint-images").upload(imagePath, imageFile, { contentType: imageFile.type, upsert: false });
      if (upload.error) { setError(upload.error.message); setLoading(false); return; }
    }
    const result = await supabase.from("complaints").insert({ reporter_id: userData.user.id, title, hostel_name: hostel, description, image_path: imagePath }).select().single();
    if (result.error) setError(result.error.message);
    else { setComplaints([mapComplaint(result.data as Record<string, unknown>), ...complaints]); setTitle(""); setDescription(""); setImageFile(null); setShowForm(false); setNotice("Your complaint was submitted to the admin queue."); }
    setLoading(false);
  }

  async function assign(id: string) {
    setError("");
    if (!assignEmail.toLowerCase().endsWith("@nitp.ac.in")) { setError("Enter a valid @nitp.ac.in staff email."); return; }
    if (!supabase) { setComplaints(complaints.map((c) => c.id === id ? { ...c, assigned: assignEmail, status: "Assigned" } : c)); setAssignEmail(""); setNotice("Demo issue assigned."); return; }
    const staff = await supabase.from("profiles").select("id,full_name,email").eq("email", assignEmail.toLowerCase()).eq("role", "staff").maybeSingle();
    if (staff.error || !staff.data) { setError(staff.error?.message || "No staff account was found for that email."); return; }
    const target = complaints.find((item) => item.id === id);
    if (!target) return;
    const update = await supabase.from("complaints").update({ assigned_staff_id: staff.data.id, status: "assigned" }).eq("id", target.dbId);
    if (update.error) setError(update.error.message);
    else { setComplaints(complaints.map((c) => c.id === id ? { ...c, assigned: assignEmail, status: "Assigned" } : c)); setAssignEmail(""); setNotice("Issue assigned. The staff member will see it in their queue."); }
  }

  async function completeTask(item: Complaint) {
    if (supabase) {
      const update = await supabase.from("complaints").update({ status: "resolved" }).eq("id", item.dbId);
      if (update.error) { setError(update.error.message); return; }
    }
    setComplaints(complaints.map((c) => c.id === item.id ? { ...c, status: "Completed" } : c)); setNotice("Task marked completed.");
  }

  if (!ready) return <main className="guard-page"><p>Loading workspace…</p></main>;
  if (!session) return <main className="guard-page"><p>{error || "Please sign in to continue."}</p><Link href="/login" className="button button-primary">Go to sign in</Link></main>;
  const visible = role === "student" ? complaints : role === "staff" ? complaints.filter((c) => c.status !== "Pending review") : complaints;
  const active = visible.filter((c) => c.status !== "Resolved" && c.status !== "Completed").length;

  return <main className="workspace"><Header role={role} email={session.email} onLogout={async () => { if (supabase) await supabase.auth.signOut(); localStorage.removeItem("campusfix-session"); router.push("/"); }}/><div className="workspace-main"><div className="workspace-header"><div><div className="kicker"><span/> {role === "student" ? "STUDENT WORKSPACE" : role === "admin" ? "ADMIN CONTROL ROOM" : "STAFF WORK QUEUE"}</div><h1>{role === "student" ? `Hello, ${session.name.split(" ")[0]}.` : role === "admin" ? "Keep campus moving." : "Your work queue."}</h1><p>{role === "student" ? "Raise an issue and keep an eye on its progress." : role === "admin" ? "Review complaints, assign ownership, and stay ahead of delays." : "Everything assigned to you, in one focused place."}</p></div>{role === "student" && <button className="button button-primary" onClick={() => setShowForm(!showForm)}><Plus size={16}/> Report an issue</button>}</div>{error && <div className="form-error" style={{ marginBottom: 18 }}>{error}</div>}{notice && <div className="success-note" style={{ marginBottom: 18 }}>{notice}</div>}{role === "student" && showForm && <form className="panel form-panel" onSubmit={addComplaint}><h2>Report a campus issue</h2><p className="panel-desc">Give the admin team enough detail to route this quickly.</p><div className="dashboard-grid" style={{ gridTemplateColumns: "1fr 1fr", gap: 14 }}><label className="form-field"><span>WHAT NEEDS FIXING?</span><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Water cooler not working"/></label><label className="form-field"><span>HOSTEL</span><select value={hostel} onChange={(e) => setHostel(e.target.value)}><option>Ashoka Hostel</option><option>Rajendra Hostel</option><option>Gandhi Hostel</option><option>Vishweshwarayya Hostel</option></select></label></div><label className="form-field"><span>DESCRIBE THE PROBLEM</span><textarea required rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What happened, and where exactly?"/></label><div className="upload-box"><Camera size={16}/> Add a problem image <span>(optional)</span><input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} style={{ marginLeft: "auto", maxWidth: 190 }}/></div><button className="button button-primary" disabled={loading}>{loading ? "Submitting…" : "Submit complaint"} <Send size={15}/></button></form>}
    <div className="stats"><div className="stat"><span>{role === "staff" ? "Assigned to you" : role === "admin" ? "Total complaints" : "My complaints"}</span><strong>{visible.length}</strong></div><div className="stat green"><span>Active</span><strong>{active}</strong></div><div className="stat"><span>Resolved</span><strong>{visible.length - active}</strong></div></div><div className="dashboard-grid"><section className="panel"><h2>{role === "admin" ? "Complaint queue" : role === "staff" ? "Assigned tasks" : "My complaints"}</h2><p className="panel-desc">{loading ? "Syncing with Supabase…" : role === "admin" ? "All recent reports from the campus community." : "Updates and ownership at a glance."}</p>{visible.map((c) => <div className="complaint-item" key={c.id}><div className="complaint-meta"><div><strong>{c.title}</strong><small>{c.id} · {c.hostel} · {c.created}</small></div><Status value={c.status}/></div>{role === "admin" && <div className="assign-row" style={{ marginTop: 12 }}><label className="form-field"><span>ASSIGN TO STAFF EMAIL</span><input value={assignEmail} onChange={(e) => setAssignEmail(e.target.value)} placeholder="staff@nitp.ac.in"/></label><button className="button button-primary compact-button" onClick={() => void assign(c.id)}>Assign</button></div>}{role === "staff" && <button className="button button-primary compact-button" style={{ marginTop: 13 }} onClick={() => void completeTask(c)}>Mark completed <CheckCircle2 size={14}/></button>}</div>)}</section><aside className="panel"><h2>{role === "student" ? "Good to know" : "Quick view"}</h2><p className="panel-desc">{role === "student" ? "A little detail helps the right person act faster." : "Keep the essentials close."}</p><div className="staff-card"><span><strong><ClipboardList size={15} style={{ verticalAlign: "middle", marginRight: 7 }}/> Clear descriptions</strong><small>Help teams understand the issue first time.</small></span></div><div className="staff-card"><span><strong><CheckCircle2 size={15} style={{ verticalAlign: "middle", marginRight: 7 }}/> Visible progress</strong><small>Every status update is recorded.</small></span></div><div className="staff-card"><span><strong><Shield size={15} style={{ verticalAlign: "middle", marginRight: 7 }}/> Private by design</strong><small>Your account is limited to your role.</small></span></div></aside></div></div></main>;
}
