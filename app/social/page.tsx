"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { browserSupabase } from "../lib/supabase-browser";

type Circle = { id: string; name: string; owner_id: string };
type Invitation = { id: string; circle_id: string; circle_name: string; expires_at: string };
type Member = { circle_id: string; user_id: string };
type DirectoryEntry = { user_id: string; email: string };
type Event = { id: string; circle_id: string; title: string; event_date: string; place: string };
type Contribution = { id: string; event_id: string; circle_id: string; author_id: string; story: string; ai_consent: boolean; media_path: string | null; media_name: string | null };

const mediaTypes = ["image/jpeg", "image/png", "image/webp", "image/gif", "video/mp4", "video/webm", "audio/mpeg", "audio/mp4", "audio/ogg", "audio/webm", "application/pdf", "text/plain"];

function message(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

export default function SocialPage() {
  const [supabase] = useState(() => {
    try { return browserSupabase(); } catch { return null; }
  });
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [circles, setCircles] = useState<Circle[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [directory, setDirectory] = useState<DirectoryEntry[]>([]);
  const [circleId, setCircleId] = useState("");
  const [circleName, setCircleName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [events, setEvents] = useState<Event[]>([]);
  const [eventId, setEventId] = useState("");
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventPlace, setEventPlace] = useState("");
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [story, setStory] = useState("");
  const [consent, setConsent] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [reconstruction, setReconstruction] = useState<{ story: string; sources: string[] } | null>(null);
  const [editing, setEditing] = useState("");
  const [editStory, setEditStory] = useState("");
  const circleRequest = useRef(0);
  const eventRequest = useRef(0);
  const contributionRequest = useRef(0);

  const circle = circles.find((item) => item.id === circleId);
  const isOwner = circle?.owner_id === user?.id;
  const eligible = useMemo(() => contributions.filter((entry) => entry.ai_consent), [contributions]);

  const refreshCircles = useCallback(async () => {
    if (!supabase) return;
    const requestId = ++circleRequest.current;
    const [circleResult, inviteResult] = await Promise.all([
      supabase.from("memory_circles").select("id,name,owner_id").order("created_at"),
      supabase.rpc("pending_circle_invitations"),
    ]);
    if (circleResult.error) throw circleResult.error;
    if (inviteResult.error) throw inviteResult.error;
    if (requestId !== circleRequest.current) return;
    setCircles(circleResult.data);
    setInvitations(inviteResult.data);
    setCircleId((current) => circleResult.data.some((item) => item.id === current) ? current : circleResult.data[0]?.id ?? "");
  }, [supabase]);

  const refreshCircle = useCallback(async (id: string) => {
    const requestId = ++eventRequest.current;
    if (!supabase || !id) { setEvents([]); setMembers([]); setEventId(""); return; }
    const [eventResult, memberResult] = await Promise.all([
      supabase.from("circle_events").select("id,circle_id,title,event_date,place").eq("circle_id", id).order("event_date", { ascending: false }),
      supabase.from("circle_members").select("circle_id,user_id").eq("circle_id", id),
    ]);
    if (eventResult.error) throw eventResult.error;
    if (memberResult.error) throw memberResult.error;
    if (requestId !== eventRequest.current) return;
    setEvents(eventResult.data);
    setMembers(memberResult.data);
    setEventId((current) => eventResult.data.some((item) => item.id === current) ? current : eventResult.data[0]?.id ?? "");
  }, [supabase]);

  const refreshContributions = useCallback(async (id: string) => {
    const requestId = ++contributionRequest.current;
    if (!supabase || !id) { setContributions([]); return; }
    const { data, error: resultError } = await supabase.from("event_contributions").select("id,event_id,circle_id,author_id,story,ai_consent,media_path,media_name").eq("event_id", id).order("created_at");
    if (resultError) throw resultError;
    if (requestId !== contributionRequest.current) return;
    setContributions(data);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    if (new URLSearchParams(window.location.search).has("auth_error")) setError("The sign-in link is invalid or expired. Request a new one in this browser.");
    let active = true;
    supabase.auth.getUser().then(({ data, error: authError }) => {
      if (!active) return;
      if (authError && authError.name !== "AuthSessionMissingError") setError("Could not verify your session. Please sign in again.");
      setUser(data.user);
      setReady(true);
    });
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    return () => { active = false; subscription.subscription.unsubscribe(); };
  }, [supabase]);

  useEffect(() => {
    if (!user) { circleRequest.current++; setCircles([]); setInvitations([]); setCircleId(""); return; }
    refreshCircles().catch((reason) => setError(message(reason)));
  }, [user, refreshCircles]);

  useEffect(() => {
    setEventId("");
    setEvents([]);
    setMembers([]);
    setDirectory([]);
    setContributions([]);
    setInviteEmail("");
    setEventTitle("");
    setEventDate("");
    setEventPlace("");
    refreshCircle(circleId).catch((reason) => setError(message(reason)));
  }, [circleId, refreshCircle]);

  useEffect(() => {
    if (!supabase || !isOwner || !circleId) { setDirectory([]); return; }
    let active = true;
    supabase.rpc("circle_member_directory", { target: circleId }).then(({ data, error: resultError }) => {
      if (!active) return;
      if (resultError) setError(message(resultError));
      else setDirectory(data);
    });
    return () => { active = false; };
  }, [supabase, isOwner, circleId, members]);

  useEffect(() => {
    setSelected([]);
    setReconstruction(null);
    setContributions([]);
    setStory("");
    setConsent(false);
    setFile(null);
    setFileKey((current) => current + 1);
    setEditing("");
    refreshContributions(eventId).catch((reason) => setError(message(reason)));
  }, [eventId, refreshContributions]);

  async function run(action: () => Promise<void>) {
    setError("");
    setNotice("");
    setBusy(true);
    try { await action(); } catch (reason) { setError(message(reason)); } finally { setBusy(false); }
  }

  const signIn = (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    void run(async () => {
      const { error: authError } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
      if (authError) throw authError;
      setNotice("Check your email for a sign-in link. Open it in this browser.");
    });
  };

  const createCircle = (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user) return;
    void run(async () => {
      const { data, error: resultError } = await supabase.rpc("create_memory_circle", { circle_name: circleName.trim() });
      if (resultError) throw resultError;
      setCircleName("");
      await refreshCircles();
      setCircleId(data);
      setNotice("Circle created. Invite someone to share it.");
    });
  };

  const acceptInvite = (id: string) => {
    if (!supabase || !user) return;
    void run(async () => {
      const { data, error: resultError } = await supabase.rpc("accept_circle_invitation", { invitation_id: id });
      if (resultError) throw resultError;
      await refreshCircles();
      setCircleId(data);
      setNotice("You joined the circle.");
    });
  };

  const invite = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => {
      const response = await fetch("/api/social/invite", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ circleId, email: inviteEmail }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setInviteEmail("");
      setNotice("Invitation email sent.");
    });
  };

  const addEvent = (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user) return;
    void run(async () => {
      const { data, error: resultError } = await supabase.from("circle_events").insert({ circle_id: circleId, created_by: user.id, title: eventTitle.trim(), event_date: eventDate, place: eventPlace.trim() }).select("id").single();
      if (resultError) throw resultError;
      setEventTitle(""); setEventDate(""); setEventPlace("");
      await refreshCircle(circleId);
      setEventId(data.id);
      setNotice("Event added to your shared timeline.");
    });
  };

  const addContribution = (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !user) return;
    void run(async () => {
      let mediaPath: string | null = null;
      if (file) {
        if (!mediaTypes.includes(file.type) || file.size > 25 * 1024 * 1024) throw new Error("Choose a supported file under 25 MB.");
        mediaPath = `${circleId}/${user.id}/${crypto.randomUUID()}`;
        const { error: uploadError } = await supabase.storage.from("circle-media").upload(mediaPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
      }
      const { error: resultError } = await supabase.from("event_contributions").insert({ event_id: eventId, circle_id: circleId, author_id: user.id, story: story.trim(), ai_consent: consent, media_path: mediaPath, media_name: file?.name ?? null });
      if (resultError) {
        if (mediaPath) {
          const { error: cleanupError } = await supabase.storage.from("circle-media").remove([mediaPath]);
          if (cleanupError) throw new Error("Could not save your contribution or remove its uploaded file. Contact support.");
        }
        throw resultError;
      }
      setStory(""); setConsent(false); setFile(null); setFileKey((current) => current + 1);
      await refreshContributions(eventId);
      setNotice("Your perspective was added.");
    });
  };

  const updateConsent = (entry: Contribution, value: boolean) => {
    if (!supabase) return;
    void run(async () => {
      const { error: resultError } = await supabase.from("event_contributions").update({ ai_consent: value }).eq("id", entry.id).select("id").single();
      if (resultError) throw resultError;
      setSelected([]); setReconstruction(null);
      await refreshContributions(eventId);
      setNotice("Your AI consent was updated.");
    });
  };

  const saveEdit = (event: FormEvent, entry: Contribution) => {
    event.preventDefault();
    if (!supabase) return;
    void run(async () => {
      const { error: resultError } = await supabase.from("event_contributions").update({ story: editStory.trim() }).eq("id", entry.id).eq("author_id", user?.id).select("id").single();
      if (resultError) throw resultError;
      setEditing(""); setSelected([]); setReconstruction(null);
      await refreshContributions(eventId);
      setNotice("Your perspective was updated.");
    });
  };

  const deleteContribution = (entry: Contribution) => {
    if (!supabase || !window.confirm("Delete your perspective from this circle?")) return;
    void run(async () => {
      if (entry.media_path) {
        const { error: cleanupError } = await supabase.storage.from("circle-media").remove([entry.media_path]);
        if (cleanupError) throw new Error("The attachment could not be deleted. Your perspective is still available; please retry.");
      }
      const { error: resultError } = await supabase.from("event_contributions").delete().eq("id", entry.id).select("id").single();
      if (resultError) {
        if (entry.media_path) throw new Error("The attachment was deleted, but the perspective could not be deleted. Please retry.");
        throw resultError;
      }
      setSelected([]); setReconstruction(null);
      await refreshContributions(eventId);
      setNotice("Your perspective was deleted.");
    });
  };

  const deleteAccount = () => {
    if (!supabase || window.prompt("Delete your account, its cloud private archive and attachments, and shared contributions and attachments? Any unsynced archive copies on this device will remain. Events remain without your account as creator, and other members' content may still mention you. Owners must resolve their circles first. Type DELETE to continue.") !== "DELETE") return;
    void run(async () => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const response = await fetch("/api/social/delete-account", { method: "POST" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (result.complete === true) {
          const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
          setUser(null);
          if (signOutError) throw new Error("Your account and cloud private archive were deleted, but local sign-out failed. Unsynced archive copies on this device remain. Contact the administrator.");
          setNotice("Your account, cloud archive and attachments, and shared contributions were deleted. Unsynced archive copies on this device remain.");
          return;
        }
        if (result.complete !== false) throw new Error("The deletion service returned an unexpected response. Please retry.");
      }
      throw new Error("Deletion is still in progress. Please retry to continue.");
    });
  };

  const openMedia = (entry: Contribution) => {
    if (!supabase || !entry.media_path || !entry.media_name) return;
    void run(async () => {
      const { data, error: resultError } = await supabase.storage.from("circle-media").createSignedUrl(entry.media_path!, 60, { download: entry.media_name! });
      if (resultError) throw resultError;
      window.location.assign(data.signedUrl);
    });
  };

  const reconstruct = () => {
    void run(async () => {
      const response = await fetch("/api/social/reconstruct", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ eventId, contributionIds: selected }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setReconstruction(result);
    });
  };

  return (
    <main className="social-shell">
      <header className="social-header"><Link href="/" className="brand"><span className="brand-name">Rewind AI<span className="brand-period">.</span></span></Link><Link href="/" className="social-back">← Your private archive</Link></header>
      <div className="social-content">
        <p className="eyebrow">✳ TOGETHER IS A BEAUTIFUL PLACE</p>
        <h1>Memories are better <em>together.</em></h1>
        <p className="social-lead">Create a private circle, bring your people in, and tell the story from every side.</p>
        {error && <p className="social-alert" role="alert">{error}</p>}
        {notice && <p className="social-notice" role="status">{notice}</p>}
        {!supabase ? <p className="social-alert">Shared circles are not configured. Your private archive is still available.</p> : !ready ? <p>Loading your space…</p> : !user ? (
          <section className="social-panel social-login"><h2>Come on in.</h2><p>Sign in with an email link to access your circles and private cloud archive.</p><form onSubmit={signIn} className="social-inline"><label className="sr-only" htmlFor="social-email">Email address</label><input id="social-email" type="email" placeholder="Your email address" value={email} onChange={(event) => setEmail(event.target.value)} required /><button className="primary-button" disabled={busy}>Send sign-in link</button></form></section>
        ) : (
          <>
            <div className="social-account"><span>Signed in as {user.email}</span><button className="text-button" disabled={busy} onClick={() => void run(async () => { const { error: signOutError } = await supabase.auth.signOut(); if (signOutError) throw signOutError; })}>Sign out</button><button className="text-button" disabled={busy} onClick={deleteAccount}>Delete account</button></div>
            {invitations.length > 0 && <section className="social-panel"><h2>Your invitations</h2><p>Invitations are only available to the verified email address they were sent to.</p>{invitations.map((item) => <div className="social-list-row" key={item.id}><span>{item.circle_name} · expires {new Date(item.expires_at).toLocaleDateString()}</span><button className="social-secondary" disabled={busy} onClick={() => acceptInvite(item.id)}>Join circle</button></div>)}</section>}
            <section className="social-panel"><div className="social-section-head"><div><p className="eyebrow">01 / YOUR PEOPLE</p><h2>Memory circles.</h2><p>Only circle members can see what is shared here.</p></div></div><form className="social-inline" onSubmit={createCircle}><label className="sr-only" htmlFor="circle-name">New circle name</label><input id="circle-name" placeholder="Name your circle" value={circleName} onChange={(event) => setCircleName(event.target.value)} maxLength={100} required /><button className="primary-button" disabled={busy}>Create circle</button></form>
              <div className="social-pills">{circles.map((item) => <button key={item.id} className={`scene-button ${circleId === item.id ? "active" : ""}`} disabled={busy} onClick={() => setCircleId(item.id)} aria-pressed={circleId === item.id}>{item.name}</button>)}</div>
            </section>
            {circle && <section className="social-panel"><p className="eyebrow">02 / {circle.name}</p><h2>Your circle, your stories.</h2><p>{members.length} {members.length === 1 ? "member" : "members"} · {isOwner ? "You are the owner" : "You are a member"}</p>
              {isOwner && <><form className="social-inline" onSubmit={invite}><label className="sr-only" htmlFor="invite-email">Invite by email</label><input id="invite-email" type="email" placeholder="Family or friend’s email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} required /><button className="social-secondary" disabled={busy}>Send invitation</button></form><div className="social-members">{members.filter((item) => item.user_id !== user.id).map((item) => <div className="social-list-row" key={item.user_id}><span>{directory.find((entry) => entry.user_id === item.user_id)?.email ?? `Member ${item.user_id.slice(0, 8)}`}</span><button className="text-button" disabled={busy} onClick={() => { if (!window.confirm("Remove this member from the circle? They will lose access to its shared memories.")) return; void run(async () => { const { error: resultError } = await supabase.from("circle_members").delete().eq("circle_id", circleId).eq("user_id", item.user_id).select("user_id").single(); if (resultError) throw resultError; await refreshCircle(circleId); setNotice("Member removed."); }); }}>Remove</button></div>)}</div></>}
              <h3>Add a moment to the timeline</h3><form className="social-form" onSubmit={addEvent}><label>What happened?<input value={eventTitle} onChange={(event) => setEventTitle(event.target.value)} maxLength={150} required /></label><div className="social-form-row"><label>When?<input type="date" value={eventDate} onChange={(event) => setEventDate(event.target.value)} required /></label><label>Where? <span>(optional)</span><input value={eventPlace} onChange={(event) => setEventPlace(event.target.value)} maxLength={200} /></label></div><button className="primary-button" disabled={busy}>Add event</button></form>
            </section>}
            {circle && <section className="social-panel"><p className="eyebrow">03 / A SHARED TIMELINE</p><h2>One moment, many perspectives.</h2>{events.length === 0 ? <p>Add the first event to begin your timeline.</p> : <div className="social-events">{events.map((item) => <button key={item.id} className={`social-event ${eventId === item.id ? "active" : ""}`} disabled={busy} onClick={() => setEventId(item.id)} aria-pressed={eventId === item.id}><span>{item.event_date}</span><strong>{item.title}</strong>{item.place && <small>{item.place}</small>}</button>)}</div>}
              {eventId && <><h3>Add your perspective</h3><form className="social-form" onSubmit={addContribution}><label>What do you remember?<textarea value={story} onChange={(event) => setStory(event.target.value)} rows={4} maxLength={10000} required /></label><label>Attach a file <span>(optional, 25 MB maximum)</span><input key={fileKey} type="file" accept={mediaTypes.join(",")} onChange={(event) => setFile(event.target.files?.[0] ?? null)} /></label><label className="social-checkbox"><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} /><span>I consent to my text being sent to OpenAI when a circle member chooses to reconstruct this event. Media is not sent. I can change this later.</span></label><button className="primary-button" disabled={busy}>Share perspective</button></form>
                <h3>Perspectives</h3>{contributions.length === 0 && <p>No perspectives yet. Add the first piece of the story.</p>}{contributions.map((entry, index) => <article className="social-contribution" key={entry.id}><div><strong>{entry.author_id === user.id ? "Your perspective" : `Member ${index + 1}`}</strong><span>{entry.ai_consent ? "AI consent on" : "Not shared with AI"}</span></div>{editing === entry.id ? <form className="social-form" onSubmit={(event) => saveEdit(event, entry)}><label>Edit your perspective<textarea value={editStory} onChange={(event) => setEditStory(event.target.value)} maxLength={10000} rows={4} required /></label><div><button className="social-secondary" disabled={busy}>Save changes</button>{" "}<button className="text-button" type="button" onClick={() => setEditing("")}>Cancel</button></div></form> : <p>{entry.story}</p>}{entry.media_name && <button className="text-button" disabled={busy} onClick={() => openMedia(entry)}>Download {entry.media_name} ↗</button>}{entry.author_id === user.id && <><div className="social-entry-actions"><button className="text-button" type="button" onClick={() => { setEditing(entry.id); setEditStory(entry.story); }}>Edit perspective</button><button className="text-button" type="button" disabled={busy} onClick={() => deleteContribution(entry)}>Delete perspective</button></div><label className="social-checkbox"><input type="checkbox" checked={entry.ai_consent} disabled={busy} onChange={(event) => updateConsent(entry, event.target.checked)} /><span>Allow my text to be sent to OpenAI for reconstruction</span></label></>}</article>)}
                <div className="social-reconstruct"><h3>Bring the story together ✳</h3><p>Choose opted-in perspectives. Their text will be sent to OpenAI; attachments are not included. The result is a draft and may contain errors.</p>{eligible.map((entry, index) => <label className="social-checkbox" key={entry.id}><input type="checkbox" checked={selected.includes(entry.id)} onChange={(event) => { setSelected((current) => event.target.checked ? [...current, entry.id] : current.filter((id) => id !== entry.id)); setReconstruction(null); }} /><span>{entry.author_id === user.id ? "Your perspective" : `Opted-in perspective ${index + 1}`}: {entry.story.slice(0, 100)}{entry.story.length > 100 ? "…" : ""}</span></label>)}{eligible.length === 0 && <p>No contributors have opted in to AI reconstruction yet.</p>}<button className="social-secondary" disabled={busy || selected.length === 0} onClick={reconstruct}>Send selected text to OpenAI and reconstruct</button>{reconstruction && <div className="social-result"><strong>AI-generated draft · verify before sharing</strong><p>{reconstruction.story}</p><small>Sources: {reconstruction.sources.map((id, index) => `[${index + 1}] ${contributions.find((entry) => entry.id === id)?.story.slice(0, 80) ?? "Unavailable"}`).join(" · ")}</small></div>}</div>
              </>}
            </section>}
          </>
        )}
      </div>
    </main>
  );
}
