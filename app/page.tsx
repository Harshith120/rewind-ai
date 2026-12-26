"use client";

import { ChangeEvent, FormEvent, SyntheticEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import ParticleShowcase from "./ParticleShowcase";
import WaitlistForm from "./WaitlistForm";
import { browserSupabase } from "./lib/supabase-browser";
import {
  deletePrivateMemory,
  loadPrivateMemories,
  savePrivateMemory,
  type PrivateMemory,
} from "./lib/private-memories";

type Memory = PrivateMemory;

const databaseName = "rewind-local";
const allowedMemoryMediaTypes = [
  "application/pdf", "text/plain", "text/markdown",
];
const isAllowedMemoryFile = (type: string) =>
  allowedMemoryMediaTypes.includes(type) ||
  type.startsWith("image/") ||
  type.startsWith("video/") ||
  type.startsWith("audio/");
const starterMemories: Memory[] = [
  {
    id: "starter-1",
    title: "The little blue house",
    story:
      "A slow Saturday at Grandma's. The kitchen smelled like cinnamon, the windows were open, and she taught me how to make her apple pie from memory.",
    date: "2019-10-12",
    people: ["Grandma"],
    place: "Portland, Oregon",
    kind: "Story",
    createdAt: 1,
  },
  {
    id: "starter-2",
    title: "Somewhere above the clouds",
    story:
      "Our first trip to the coast together. We missed the trail turn, found a quiet overlook, and stayed until the whole sky turned pink.",
    date: "2021-06-18",
    people: ["Maya"],
    place: "Big Sur, California",
    kind: "Photo",
    createdAt: 2,
  },
  {
    id: "starter-3",
    title: "A toast to new beginnings",
    story:
      "Everyone squeezed around the tiny apartment table to celebrate the new job. Dad made a toast, and Mom cried before the cake was even cut.",
    date: "2023-02-04",
    people: ["Mom", "Dad"],
    place: "Brooklyn, New York",
    kind: "Moment",
    createdAt: 3,
  },
  {
    id: "starter-4",
    title: "Rainy day, perfect day",
    story:
      "We got caught in the rain after the museum and ducked into a little bookshop. Maya picked out a book for the train ride home.",
    date: "2021-06-20",
    people: ["Maya"],
    place: "Big Sur, California",
    kind: "Note",
    createdAt: 4,
  },
];

const navItems = [
  { id: "home", label: "Home", icon: "home" },
  { id: "timeline", label: "Your timeline", icon: "timeline" },
  { id: "memories", label: "All memories", icon: "memories" },
] as const;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("memories", { keyPath: "id" });
      for (const memory of starterMemories) store.put(memory);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local memory storage."));
  });
}

async function removeLocalMemory(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("memories", "readwrite");
    transaction.objectStore("memories").delete(id);
    transaction.oncomplete = () => {
      db.close();
      resolve();
    };
    transaction.onabort = () => {
      db.close();
      reject(transaction.error ?? new Error("Could not delete this memory."));
    };
  });
}

async function readMemories(): Promise<Memory[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("memories", "readonly").objectStore("memories").getAll();
    request.onsuccess = () => {
      db.close();
      resolve(request.result as Memory[]);
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("Could not read your memories."));
    };
  });
}

function formatDate(date: string, options: Intl.DateTimeFormatOptions = {}) {
  if (!date) return "Date not set";
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return "Date not set";
  return parsed.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    ...options,
  });
}

function getRelated(memory: Memory, memories: Memory[]) {
  const words = new Set(
    `${memory.title} ${memory.story}`
      .toLowerCase()
      .match(/[a-z0-9']{4,}/g) ?? [],
  );
  const stopWords = new Set(["that", "this", "with", "from", "were", "they", "there", "their", "until", "into"]);
  return memories
    .filter((other) => other.id !== memory.id)
    .map((other) => {
      const sharedPeople = memory.people.filter((person) =>
        other.people.some((candidate) => candidate.toLowerCase() === person.toLowerCase()),
      ).length;
      const samePlace = Boolean(memory.place && other.place && memory.place.toLowerCase() === other.place.toLowerCase());
      const otherWords = `${other.title} ${other.story}`.toLowerCase().match(/[a-z0-9']{4,}/g) ?? [];
      const sharedWords = new Set(otherWords.filter((word) => words.has(word) && !stopWords.has(word))).size;
      return { memory: other, score: sharedPeople * 3 + (samePlace ? 3 : 0) + sharedWords };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.memory.date.localeCompare(a.memory.date))
    .slice(0, 3)
    .map((entry) => entry.memory);
}

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, React.ReactNode> = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-6h6v6" /></>,
    timeline: <><path d="M4 5h16M4 12h10M4 19h16" /><circle cx="18" cy="12" r="2" /></>,
    memories: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m4 15 5-5 4 4 3-3 4 4" /><circle cx="9" cy="8" r="1" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5" /><path d="M4 16v4h16v-4" /></>,
    close: <><path d="m6 6 12 12M18 6 6 18" /></>,
    trash: <><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6" /><path d="M10 11v5m4-5v5" /></>,
    arrow: <><path d="M5 12h14m-6-6 6 6-6 6" /></>,
    sparkles: <><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    heart: <><path d="M20.8 8.8c0 5-8.8 10-8.8 10s-8.8-5-8.8-10a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  };
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name] ?? paths.memories}
    </svg>
  );
}

function MemoryCard({
  memory,
  allMemories,
  onSelect,
}: {
  memory: Memory;
  allMemories: Memory[];
  onSelect: (memory: Memory) => void;
}) {
  const [mediaUrl, setMediaUrl] = useState(
    memory.mediaType?.startsWith("image/") ? memory.mediaUrl ?? "" : "",
  );

  useEffect(() => {
    if (memory.mediaUrl && memory.mediaType?.startsWith("image/")) {
      setMediaUrl(memory.mediaUrl);
      return;
    }
    if (!memory.media || !memory.mediaType?.startsWith("image/")) return;
    const url = URL.createObjectURL(memory.media);
    setMediaUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [memory.media, memory.mediaType]);

  const tint = ["lavender", "peach", "sage", "blue"][Number(memory.id.replace(/\D/g, "").slice(-1) || 0) % 4];

  return (
    <button className="memory-card" onClick={() => onSelect(memory)} type="button">
      <span className={`memory-art ${tint}`} style={mediaUrl ? { backgroundImage: `url("${mediaUrl}")` } : undefined}>
        {!mediaUrl && <span className="art-mark">{memory.kind === "Story" ? "✳" : memory.kind === "Note" ? "〰" : "✺"}</span>}
        <span className="kind-pill">{memory.kind}</span>
        <span className="card-heart"><Icon name="heart" size={17} /></span>
      </span>
      <span className="memory-card-copy">
        <span className="memory-date">{formatDate(memory.date, { year: undefined, month: "short", day: "numeric" })} · {new Date(`${memory.date}T12:00:00`).getFullYear()}</span>
        <span className="memory-title">{memory.title}</span>
        <span className="memory-summary">{memory.story}</span>
        <span className="memory-meta">
          {memory.place && <span><Icon name="pin" size={14} />{memory.place}</span>}
          {memory.people.length > 0 && <span>{memory.people.slice(0, 2).join(", ")}</span>}
        </span>
      </span>
      {getRelated(memory, allMemories).length > 0 && (
        <span className="related-label"><span className="related-dot" /> Connected to {getRelated(memory, allMemories).length} {getRelated(memory, allMemories).length === 1 ? "memory" : "memories"}</span>
      )}
    </button>
  );
}

export default function Home() {
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<"loading" | "signed-in" | "signed-out">("loading");
  const [accountUserId, setAccountUserId] = useState("");
  const [memories, setMemories] = useState<Memory[]>([]);
  const [activeTab, setActiveTab] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [formError, setFormError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [saving, setSaving] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    title: "",
    story: "",
    date: new Date().toISOString().slice(0, 10),
    people: "",
    place: "",
    kind: "Moment",
    file: null as File | null,
  });

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [menuOpen]);

  useEffect(() => {
    let active = true;
    try {
      const supabase = browserSupabase();
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
        if (active) {
          setAccountUserId(session?.user.id ?? "");
          setAuthStatus(session ? "signed-in" : "signed-out");
        }
      });
      void supabase.auth.getSession()
        .then(({ data, error }) => {
          if (active) {
            const session = error ? null : data.session;
            setAccountUserId(session?.user.id ?? "");
            setAuthStatus(session ? "signed-in" : "signed-out");
          }
        })
        .catch(() => {
          if (active) {
            setAccountUserId("");
            setAuthStatus("signed-out");
          }
        });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    } catch {
      setAccountUserId("");
      setAuthStatus("signed-out");
      return () => { active = false; };
    }
  }, []);

  const redirectForFeature = (event: SyntheticEvent<HTMLElement>) => {
    if (authStatus === "signed-in") return;
    const target = event.target;
    if (!(target instanceof Element) || target.closest("#waitlist, .page-footer, .brand, .top-menu-toggle")) return;
    const control = target.closest("button, a, input, textarea, select, form, [role='button']");
    if (!control) return;
    if (control instanceof HTMLAnchorElement) {
      const href = control.getAttribute("href") ?? "";
      if (href === "#waitlist" || href.startsWith("/auth") || href === "/privacy" || href === "/terms" || href.startsWith("https://") || href.startsWith("mailto:")) return;
    }
    event.preventDefault();
    event.stopPropagation();
    router.push(`/auth?mode=signup&next=${encodeURIComponent(window.location.pathname)}`);
  };

  useEffect(() => {
    if (authStatus !== "signed-in" || !accountUserId) {
      setMemories([]);
      return;
    }
    let active = true;
    setMemories([]);
    setStorageError("");
    const supabase = browserSupabase();
    void (async () => {
      try {
        const localMemories = await readMemories();
        for (const memory of localMemories) {
          await savePrivateMemory(supabase, accountUserId, memory);
          await removeLocalMemory(memory.id);
        }
      } catch {
        if (active) setStorageError("Some memories could not sync to your private account yet. Their browser copies have been kept; reconnect and refresh to retry.");
      }

      try {
        const saved = await loadPrivateMemories(supabase, accountUserId);
        if (active) setMemories(saved);
      } catch {
        if (active) setStorageError("We couldn't load your private Supabase archive. Check your connection and account settings, then refresh.");
      }
    })();
    return () => {
      active = false;
    };
  }, [accountUserId, authStatus]);

  const visibleMemories = memories;

  const addMemory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!form.title.trim() || !form.story.trim()) {
      setFormError("Add a title and a few words about this memory.");
      return;
    }
    if (form.file && (form.file.size > 25 * 1024 * 1024 || !isAllowedMemoryFile(form.file.type))) {
      setFormError("Choose a supported photo, video, audio, text, or PDF file smaller than 25 MB.");
      return;
    }
    setSaving(true);
    const kind = form.file
      ? form.file.type.startsWith("image/") ? "Photo"
        : form.file.type.startsWith("video/") ? "Video"
          : form.file.type.startsWith("audio/") ? "Audio" : "Note"
      : form.kind;
    const memory: Memory = {
      id: `memory-${crypto.randomUUID()}`,
      title: form.title.trim(),
      story: form.story.trim(),
      date: form.date,
      people: form.people.split(",").map((person) => person.trim()).filter(Boolean),
      place: form.place.trim(),
      kind,
      createdAt: Date.now(),
      ...(form.file ? { media: form.file, mediaType: form.file.type, mediaName: form.file.name } : {}),
    };
    try {
      if (!accountUserId) throw new Error("Sign in to save memories to your private archive.");
      const saved = await savePrivateMemory(browserSupabase(), accountUserId, memory);
      setMemories((current) => [saved, ...current].sort((a, b) => b.date.localeCompare(a.date)));
      setForm({ title: "", story: "", date: new Date().toISOString().slice(0, 10), people: "", place: "", kind: "Moment", file: null });
      setShowAdd(false);
    } catch {
      setFormError("We couldn't save that memory to your Supabase archive. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const deleteSelectedMemory = async () => {
    if (!selectedMemory) return;
    try {
      if (!accountUserId) throw new Error("Sign in to manage your private archive.");
      await deletePrivateMemory(browserSupabase(), accountUserId, selectedMemory);
      setMemories((current) => current.filter((memory) => memory.id !== selectedMemory.id));
      setSelectedMemory(null);
    } catch {
      setStorageError("We couldn't delete that memory and its attachment from Supabase. Please try again.");
    }
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setForm((current) => ({
      ...current,
      file,
      title: current.title || file?.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ") || "",
      kind: file?.type.startsWith("image/") ? "Photo" : file?.type.startsWith("video/") ? "Video" : "Note",
    }));
  };

  const startSampleMemory = () => {
    setFormError("");
    setForm({
      title: "Grandma’s apple pie",
      story: "The kitchen smelled like cinnamon, the windows were open, and Grandma taught me her apple pie recipe from memory.",
      date: "2019-10-12",
      people: "Grandma",
      place: "Portland, Oregon",
      kind: "Story",
      file: null,
    });
    setShowAdd(true);
  };

  const openTimelineSample = () => {
    setActiveTab("timeline");
    document.getElementById("moments-section")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="app-shell">
      <section className="main-panel" onClickCapture={redirectForFeature} onSubmitCapture={redirectForFeature}>
        <header className="topbar">
          <a className="brand" href="#" onClick={() => { setActiveTab("home"); }}>
            <img className="brand-logo" src="/rewind-profile.png" alt="" />
            <span className="brand-name">Rewind <span>AI</span></span>
          </a>
          <div className="topbar-actions">
            <div className="top-menu" ref={menuRef}>
              <button
                className="top-menu-toggle"
                type="button"
                aria-expanded={menuOpen}
                aria-controls="header-menu"
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span>Menu</span><span className={`menu-chevron${menuOpen ? " is-open" : ""}`} aria-hidden="true">⌄</span>
              </button>
              {menuOpen && (
                <div className="menu-dropdown" id="header-menu">
                  <span className="local-badge"><span /> {authStatus === "signed-in" ? "PRIVATE ARCHIVE" : "EARLY ACCESS"}</span>
                  <div className="menu-divider" />
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      className={`menu-item${activeTab === item.id ? " active" : ""}`}
                      type="button"
                      onClick={() => { setActiveTab(item.id); setMenuOpen(false); }}
                    >
                      {item.label}
                    </button>
                  ))}
                  <Link href="/social" className="menu-item" onClick={() => setMenuOpen(false)}>Memory circles</Link>
                  <Link href="/auth?mode=signin" className="menu-item" onClick={() => setMenuOpen(false)}>Sign in</Link>
                  <button className="menu-item" type="button" onClick={() => { setShowAdd(true); setMenuOpen(false); }}>Add a memory</button>
                </div>
              )}
            </div>
            <Link href="#waitlist" className="top-add top-waitlist">Join the waitlist</Link>
          </div>
        </header>

        <div className="page-content">
          {storageError && <div className="storage-warning" role="alert">{storageError}</div>}
          <ParticleShowcase />

          <section className="feature-tour" aria-labelledby="feature-tour-heading">
            <div className="feature-tour-heading">
              <div>
                <p className="eyebrow">MADE FOR THE MOMENTS THAT MATTER</p>
                <h2 id="feature-tour-heading">A home for your <em>whole story.</em></h2>
              </div>
              <p>Capture the little details, keep them close, and find your way back when it matters.</p>
            </div>
            <div className="feature-grid">
              <article className="feature-card">
                <div className="feature-card-top"><span>01 / CAPTURE</span><span className="feature-card-icon">＋</span></div>
                <h3>Save the small things.</h3>
                <div className="feature-demo capture-demo" aria-hidden="true">
                  <span>OCT 12 · PORTLAND</span>
                  <strong>Grandma’s apple pie</strong>
                  <small>cinnamon · open windows · one old recipe</small>
                </div>
                <button className="feature-action" onClick={startSampleMemory} type="button">Try a sample memory <Icon name="arrow" size={15} /></button>
              </article>

              <article className="feature-card">
                <div className="feature-card-top"><span>02 / ORGANIZE</span><span className="feature-card-icon"><Icon name="timeline" size={18} /></span></div>
                <h3>See how it all connects.</h3>
                <div className="feature-demo timeline-demo" aria-hidden="true">
                  <span><i /> <b>2023</b> A toast to new beginnings</span>
                  <span><i /> <b>2021</b> Somewhere above the clouds</span>
                  <span><i /> <b>2019</b> The little blue house</span>
                </div>
                <button className="feature-action" onClick={openTimelineSample} type="button">Explore your timeline <Icon name="arrow" size={15} /></button>
              </article>

              <article className="feature-card">
                <div className="feature-card-top"><span>03 / REDISCOVER</span><span className="feature-card-icon"><Icon name="sparkles" size={18} /></span></div>
                <h3>Ask for the moment.</h3>
                <div className="feature-demo rediscover-demo" aria-hidden="true">
                  <small>ASK YOUR MEMORIES</small>
                  <p>“What did Grandma teach me?”</p>
                  <span>✳ A little apple pie story, found.</span>
                </div>
                <button className="feature-action" onClick={() => document.getElementById("moments-section")?.scrollIntoView({ behavior: "smooth", block: "start" })} type="button">Explore your memories <Icon name="arrow" size={15} /></button>
              </article>

              <article className="feature-card">
                <div className="feature-card-top"><span>04 / RELIVE</span><span className="feature-card-icon"><Icon name="sparkles" size={18} /></span></div>
                <h3>Step back into it.</h3>
                <div className="feature-demo relive-demo" aria-hidden="true">
                  <span className="relive-frame relive-frame-back" />
                  <span className="relive-frame relive-frame-front"><i>▶</i></span>
                  <small>MEMORIES, IN MOTION</small>
                </div>
                <button className="feature-action" onClick={() => document.getElementById("living-memory")?.scrollIntoView({ behavior: "smooth", block: "center" })} type="button">Explore the living preview <Icon name="arrow" size={15} /></button>
              </article>
            </div>

            <div className="feature-share">
              <span className="share-avatars" aria-hidden="true"><i>Y</i><i>M</i><i>G</i></span>
              <div><p className="eyebrow">05 / SHARE THE STORY</p><h3>Some memories are better told together.</h3><p>Invite your people into a private circle and remember every side of the moment.</p></div>
              <Link className="feature-action" href="/social">Explore Memory Circles <Icon name="arrow" size={15} /></Link>
            </div>
          </section>

          <WaitlistForm />

          <div className="archive-heading" id="archive-heading"><p className="eyebrow">YOUR PRIVATE SPACE</p><h2>Your memories, right here.</h2><p>{authStatus === "signed-in" ? "Your private archive syncs securely to your Rewind account across your devices." : "Sign in to open your private Rewind archive and keep your memories synced across devices."}</p></div>
          <nav className="main-nav" aria-label="Main navigation">
            {navItems.map((item) => (
              <button key={item.id} className={`nav-link ${activeTab === item.id ? "active" : ""}`} aria-current={activeTab === item.id ? "page" : undefined} onClick={() => { setActiveTab(item.id); }} type="button">
                <span>{item.label}</span>{item.id === "memories" && <span className="nav-count">{memories.length}</span>}
              </button>
            ))}
            <button className="nav-link nav-add" onClick={() => setShowAdd(true)} type="button"><Icon name="plus" size={17} /> Add a memory</button>
          </nav>

          <section className="moments-section" id="moments-section">
            <div className="section-heading">
              <div><p className="eyebrow"><span className="eyebrow-star">✳</span> THE GOOD STUFF LIVES HERE</p><h2>{activeTab === "timeline" ? <>A walk down <em>memory lane.</em></> : activeTab === "memories" ? <>The whole <em>collection.</em></> : <>Little moments. <em>Big feelings.</em></>}</h2><p className="section-subtitle">A few pieces of your story, waiting to be revisited.</p></div>
            </div>
            {visibleMemories.length === 0 ? (
              <div className="empty-state"><span>✳</span><h3>No moments found just yet.</h3><p>Save the first piece of your story to begin your archive.</p><button className="text-button" onClick={() => setShowAdd(true)} type="button">Add your first memory <Icon name="arrow" size={16} /></button></div>
            ) : activeTab === "timeline" ? (
              <div className="timeline">
                {visibleMemories.map((memory) => (
                  <div className="timeline-item" key={memory.id}>
                    <div className="timeline-date"><span>{new Date(`${memory.date}T12:00:00`).getFullYear()}</span><small>{formatDate(memory.date, { year: undefined, month: "short" })}</small></div>
                    <span className="timeline-marker" />
                    <MemoryCard memory={memory} allMemories={memories} onSelect={setSelectedMemory} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="memory-grid">
                {(activeTab === "home" ? visibleMemories.slice(0, 6) : visibleMemories).map((memory) => <MemoryCard key={memory.id} memory={memory} allMemories={memories} onSelect={setSelectedMemory} />)}
              </div>
            )}
          </section>

          <footer className="page-footer">
            <span>FOR ALL THE VERSIONS OF YOU. <strong>✳</strong></span>
            <nav className="footer-links" aria-label="Footer links">
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
              <a href="https://www.youtube.com/channel/UCChql5gm0LU3ykz8Vn6DACA" aria-label="Rewind AI on YouTube" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="4" /><path d="m10 9 5 3-5 3z" /></svg>
              </a>
              <a href="https://www.instagram.com/rewind.ai.official/" aria-label="Rewind AI on Instagram" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle className="social-icon-dot" cx="18" cy="6" r="1" /></svg>
              </a>
              <a href="https://www.linkedin.com/in/rewind-ai" aria-label="Rewind AI on LinkedIn" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 10v7m0-10v.01M12 17v-7m0 3a3 3 0 0 1 6 0v4" /></svg>
              </a>
            </nav>
            <span><span className="footer-dot" /> Your private archive is synced to your account</span>
          </footer>
        </div>
      </section>

      {showAdd && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowAdd(false); }}>
          <section className="memory-modal" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
            <div className="modal-heading"><div><p className="eyebrow">KEEP THIS ONE</p><h2 id="modal-heading">Save a memory</h2></div><button className="icon-button" onClick={() => setShowAdd(false)} aria-label="Close dialog" type="button"><Icon name="close" /></button></div>
            <form onSubmit={addMemory}>
              <button className={`upload-zone ${form.file ? "has-file" : ""}`} onClick={() => fileInput.current?.click()} type="button">
                <span className="upload-icon"><Icon name="upload" size={21} /></span>
                <strong>{form.file ? form.file.name : "Choose a photo, video, audio, or document"}</strong>
                <span>{form.file ? "Stored in your private Supabase archive" : "Or choose a supported file · up to 25 MB"}</span>
                <input ref={fileInput} type="file" accept={`image/*,video/*,audio/*,${allowedMemoryMediaTypes.join(",")}`} onChange={onFileChange} hidden />
              </button>
              <label className="field-label">Give this moment a name<input autoFocus maxLength={200} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="A Sunday worth remembering" /></label>
              <label className="field-label">Tell the story<textarea maxLength={10000} value={form.story} onChange={(event) => setForm({ ...form, story: event.target.value })} placeholder="What happened? What would you like to remember?" rows={3} /></label>
              <div className="form-row">
                <label className="field-label">When<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
                <label className="field-label">Where<input maxLength={200} value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} placeholder="A place or city" /></label>
              </div>
              <label className="field-label">Who was there?<input value={form.people} onChange={(event) => setForm({ ...form, people: event.target.value })} placeholder="Names, separated by commas" /></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="modal-footer"><span><span className="footer-dot" /> Private to your account</span><button className="primary-button" disabled={saving} type="submit">{saving ? "Saving..." : "Save this memory"} <Icon name="arrow" size={16} /></button></div>
            </form>
          </section>
        </div>
      )}

      {selectedMemory && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedMemory(null); }}>
          <section className="memory-modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-heading">
            <div className="modal-heading"><p className="eyebrow">{selectedMemory.kind.toUpperCase()} · {formatDate(selectedMemory.date)}</p><button className="icon-button" onClick={() => setSelectedMemory(null)} aria-label="Close dialog" type="button"><Icon name="close" /></button></div>
            <h2 id="detail-heading">{selectedMemory.title}</h2>
            {selectedMemory.mediaUrl && selectedMemory.mediaType?.startsWith("image/") && <img className="detail-media-preview" src={selectedMemory.mediaUrl} alt={selectedMemory.title} />}
            {selectedMemory.mediaName && selectedMemory.mediaUrl && <a className="attached-file" href={selectedMemory.mediaUrl} target="_blank" rel="noopener noreferrer"><Icon name="memories" size={16} /> {selectedMemory.mediaName} · open attachment</a>}
            <p className="detail-story">{selectedMemory.story}</p>
            <div className="detail-tags">
              {selectedMemory.place && <span><Icon name="pin" size={15} />{selectedMemory.place}</span>}
              {selectedMemory.people.map((person) => <span key={person}>{person}</span>)}
            </div>
            {getRelated(selectedMemory, memories).length > 0 && <div className="detail-related"><p className="eyebrow">CONNECTED MOMENTS</p>{getRelated(selectedMemory, memories).map((memory) => <button key={memory.id} onClick={() => setSelectedMemory(memory)} type="button"><span>{formatDate(memory.date, { year: undefined, month: "short", day: "numeric" })}</span>{memory.title}<Icon name="arrow" size={15} /></button>)}</div>}
            <button className="delete-memory" onClick={deleteSelectedMemory} type="button"><Icon name="trash" size={15} /> Delete this memory</button>
          </section>
        </div>
      )}
    </main>
  );
}
