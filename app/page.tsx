"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";

type Memory = {
  id: string;
  title: string;
  story: string;
  date: string;
  people: string[];
  place: string;
  kind: string;
  createdAt: number;
  media?: Blob;
  mediaType?: string;
  mediaName?: string;
};

type ChatMessage = {
  role: "assistant" | "user";
  text: string;
  matches?: Memory[];
};

const databaseName = "rewind-local";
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
      request.result.createObjectStore("memories", { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local memory storage."));
  });
}

async function removeMemory(id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("memories", "readwrite").objectStore("memories").delete(id);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("Could not delete this memory."));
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

async function writeMemory(memory: Memory): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction("memories", "readwrite").objectStore("memories").put(memory);
    request.onsuccess = () => {
      db.close();
      resolve();
    };
    request.onerror = () => {
      db.close();
      reject(request.error ?? new Error("Could not save your memory."));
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

function getMatches(question: string, memories: Memory[]) {
  const words = question.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const stopWords = new Set([
    "a", "about", "and", "are", "can", "did", "do", "find", "for", "from",
    "have", "i", "in", "is", "me", "my", "of", "on", "our", "please", "tell",
    "that", "the", "there", "to", "was", "what", "when", "where", "who", "with",
  ]);
  const terms = words.filter((word) => word.length > 1 && !stopWords.has(word));

  return memories
    .map((memory) => {
      const searchable = [
        memory.title,
        memory.story,
        memory.place,
        memory.people.join(" "),
        memory.kind,
        formatDate(memory.date),
      ]
        .join(" ")
        .toLowerCase();
      const score = terms.reduce((total, term) => total + (searchable.includes(term) ? 1 : 0), 0);
      return { memory, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || b.memory.date.localeCompare(a.memory.date))
    .slice(0, 3)
    .map((entry) => entry.memory);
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
    search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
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

function ParticleArtwork({ activeTab }: { activeTab: string }) {
  const random = (seed: number) => {
    const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return value - Math.floor(value);
  };
  const points: { x: number; y: number; size: number; opacity: number; color: string }[] = [];
  const addLine = (x1: number, y1: number, x2: number, y2: number, seed: number) => {
    for (let i = 0; i < 95; i++) {
      const progress = random(seed + i * 3);
      points.push({
        x: x1 + (x2 - x1) * progress + (random(seed + i * 3 + 1) - 0.5) * 8,
        y: y1 + (y2 - y1) * progress + (random(seed + i * 3 + 2) - 0.5) * 8,
        size: 0.7 + random(seed + i * 5) * 1.8,
        opacity: 0.65 + random(seed + i * 7) * 0.35,
        color: random(seed + i * 11) > 0.35 ? "#fffaff" : "#dc8cff",
      });
    }
  };
  if (activeTab === "timeline") {
    addLine(90, 150, 155, 95, 10);
    addLine(155, 95, 215, 145, 410);
    addLine(215, 145, 285, 60, 810);
    addLine(285, 60, 350, 115, 1210);
  } else {
    addLine(105, 163, 165, 100, 10);
    addLine(165, 100, 205, 132, 410);
    addLine(205, 132, 255, 75, 810);
    addLine(255, 75, 315, 163, 1210);
    addLine(105, 163, 315, 163, 1610);
  }
  for (let i = 0; i < 100; i++) {
    const angle = random(i + 2000) * Math.PI * 2;
    const radius = 23 + (random(i + 2300) - 0.5) * 5;
    points.push({ x: 150 + Math.cos(angle) * radius, y: 58 + Math.sin(angle) * radius, size: 0.7 + random(i + 2500) * 1.5, opacity: 0.9, color: "#fffaff" });
  }
  return (
    <svg className="particle-art" viewBox="0 0 420 230" aria-hidden="true">
      <defs><radialGradient id="particle-glow"><stop stopColor="#9b39d4" stopOpacity=".25" /><stop offset="1" stopColor="#170921" stopOpacity="0" /></radialGradient></defs>
      <ellipse cx="215" cy="118" rx="200" ry="110" fill="url(#particle-glow)" />
      <g className="particle-dust">
        {Array.from({ length: 220 }, (_, i) => {
          const angle = random(i + 3000) * Math.PI * 2;
          const radius = Math.sqrt(random(i + 4000));
          return <circle key={i} cx={210 + Math.cos(angle) * radius * 200} cy={115 + Math.sin(angle) * radius * 105} r={0.45 + random(i + 5000) * 1.1} fill={i % 5 === 0 ? "#cb79fc" : "#f7eaff"} opacity={0.25 + random(i + 6000) * 0.65} />;
        })}
      </g>
      <g className="particle-shape">{points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r={point.size} fill={point.color} opacity={point.opacity} />)}</g>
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
  const [mediaUrl, setMediaUrl] = useState("");

  useEffect(() => {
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
  const [memories, setMemories] = useState<Memory[]>([]);
  const [activeTab, setActiveTab] = useState("home");
  const [query, setQuery] = useState("");
  const [question, setQuestion] = useState("");
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [formError, setFormError] = useState("");
  const [storageError, setStorageError] = useState("");
  const [saving, setSaving] = useState(false);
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
    let active = true;
    readMemories()
      .then(async (saved) => {
        if (saved.length === 0) {
          await Promise.all(starterMemories.map(writeMemory));
          saved = starterMemories;
        }
        if (active) setMemories(saved.sort((a, b) => b.date.localeCompare(a.date)));
      })
      .catch(() => {
        if (active) setStorageError("Your browser could not open local storage. Try another browser or enable site storage.");
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleMemories = useMemo(() => {
    const filtered = memories.filter((memory) => {
      const search = query.toLowerCase().trim();
      return !search || `${memory.title} ${memory.story} ${memory.people.join(" ")} ${memory.place} ${memory.kind}`.toLowerCase().includes(search);
    });
    return activeTab === "timeline" ? filtered : filtered;
  }, [activeTab, memories, query]);

  const addMemory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    if (!form.title.trim() || !form.story.trim()) {
      setFormError("Add a title and a few words about this memory.");
      return;
    }
    if (form.file && form.file.size > 25 * 1024 * 1024) {
      setFormError("Choose a file smaller than 25 MB for this local preview.");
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
      await writeMemory(memory);
      setMemories((current) => [memory, ...current].sort((a, b) => b.date.localeCompare(a.date)));
      setForm({ title: "", story: "", date: new Date().toISOString().slice(0, 10), people: "", place: "", kind: "Moment", file: null });
      setShowAdd(false);
    } catch {
      setFormError("We couldn't save that memory in this browser. Check available storage and try again.");
    } finally {
      setSaving(false);
    }
  };

  const askMemory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    const matches = getMatches(text, memories);
    setChat((current) => [
      ...current,
      { role: "user", text },
      {
        role: "assistant",
        text: matches.length
          ? `I found ${matches.length === 1 ? "a memory" : `${matches.length} memories`} that mention this. Here’s what your archive says:`
          : "I couldn't find that in the memories saved here yet. Try another name, place, or detail—or add a memory to your archive.",
        matches,
      },
    ]);
    setQuestion("");
  };

  const exportArchive = () => {
    const exportable = memories.map(({ media: _media, ...memory }) => memory);
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), memories: exportable }, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "rewind-memories.json";
    link.click();
    URL.revokeObjectURL(link.href);
  };

  const deleteSelectedMemory = async () => {
    if (!selectedMemory) return;
    try {
      await removeMemory(selectedMemory.id);
      setMemories((current) => current.filter((memory) => memory.id !== selectedMemory.id));
      setSelectedMemory(null);
    } catch {
      setStorageError("We couldn't delete that memory from this browser. Please try again.");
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

  return (
    <main className="app-shell">
      <section className="main-panel">
        <header className="topbar">
          <a className="brand" href="#" onClick={() => { setActiveTab("home"); setQuery(""); }}>
            <span className="brand-name">Rewind AI<span className="brand-period">.</span></span>
          </a>
          <div className="topbar-actions">
            <span className="local-badge"><span /> LOCAL PREVIEW</span>
            <button className="export-button" onClick={exportArchive} type="button">Export archive <Icon name="arrow" size={15} /></button>
            <button className="icon-button" aria-label="Search memories" onClick={() => document.getElementById("memory-search")?.focus()} type="button"><Icon name="search" /></button>
            <button className="top-add" onClick={() => setShowAdd(true)} aria-label="Add memory" type="button"><Icon name="plus" size={17} /><span>Add memory</span></button>
          </div>
        </header>

        <div className="page-content">
          {storageError && <div className="storage-warning" role="alert">{storageError}</div>}
          <div className="greeting-row">
            <div>
              <p className="eyebrow"><span className="eyebrow-star">✳</span> YOUR PRIVATE MEMORY SPACE</p>
              <h1>{activeTab === "timeline" ? <>Every chapter,<br />one beautiful path.</> : activeTab === "memories" ? <>A universe of<br />moments, yours.</> : <>The moments that<br />make you, you.</>}</h1>
              <p className="page-subtitle">{activeTab === "timeline" ? "Walk through the moments that brought you here." : activeTab === "memories" ? "All the little pieces of your story, together." : "A place for everything you want to remember."}</p>
            </div>
            <ParticleArtwork activeTab={activeTab} />
          </div>

          <nav className="main-nav" aria-label="Main navigation">
            {navItems.map((item) => (
              <button key={item.id} className={`nav-link ${activeTab === item.id ? "active" : ""}`} aria-current={activeTab === item.id ? "page" : undefined} onClick={() => { setActiveTab(item.id); setQuery(""); }} type="button">
                <span>{item.label}</span>{item.id === "memories" && <span className="nav-count">{memories.length}</span>}
              </button>
            ))}
            <button className="nav-link nav-add" onClick={() => setShowAdd(true)} type="button"><Icon name="plus" size={17} /> Add a memory</button>
          </nav>

          <section className="search-panel" aria-label="Ask your memories">
            <span className="search-sparkle"><Icon name="sparkles" size={19} /></span>
            <div className="search-intro"><span>THE MEMORY FINDER</span><strong>It&apos;s in here somewhere.</strong></div>
            <form className="search-form" onSubmit={askMemory}>
              <label className="sr-only" htmlFor="memory-search">Ask a question about your memories</label>
              <input id="memory-search" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Search a name, place, or detail..." />
              <button type="submit" disabled={!question.trim()} aria-label="Search your memories"><Icon name="arrow" size={18} /></button>
            </form>
            <span className="search-hint">TRY “MAYA IN CALIFORNIA” ↗</span>
          </section>

          {chat.length > 0 && (
            <section className="chat-results" aria-live="polite">
              {chat.slice(-4).map((message, index) => (
                <div className={`chat-message ${message.role}`} key={`${message.role}-${index}-${message.text}`}>
                  <span className="chat-avatar">{message.role === "assistant" ? "✳" : "H"}</span>
                  <div className="chat-copy">
                    <strong>{message.role === "assistant" ? "Your memory guide" : "You"}</strong>
                    <p>{message.text}</p>
                    {message.matches?.map((memory) => (
                      <button className="answer-memory" key={memory.id} onClick={() => setSelectedMemory(memory)} type="button">
                        <span className="answer-date">{formatDate(memory.date, { year: undefined, month: "short", day: "numeric" })}</span>
                        <strong>{memory.title}</strong><span>{memory.story}</span><Icon name="arrow" size={15} />
                      </button>
                    ))}
                    {message.role === "assistant" && message.matches && <small className="grounding-note">Based only on memories in this device’s archive.</small>}
                  </div>
                </div>
              ))}
            </section>
          )}

          <section className="moments-section">
            <div className="section-heading">
              <div><p className="eyebrow"><span className="eyebrow-star">✳</span> THE GOOD STUFF LIVES HERE</p><h2>{activeTab === "timeline" ? <>A walk down <em>memory lane.</em></> : activeTab === "memories" ? <>The whole <em>collection.</em></> : <>Little moments. <em>Big feelings.</em></>}</h2><p className="section-subtitle">A few pieces of your story, waiting to be revisited.</p></div>
              <label className="filter-search">
                <Icon name="search" size={16} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a memory" aria-label="Filter memories" />
              </label>
            </div>
            {visibleMemories.length === 0 ? (
              <div className="empty-state"><span>✳</span><h3>No moments found just yet.</h3><p>Try another search, or save the first piece of your story.</p><button className="text-button" onClick={() => setShowAdd(true)} type="button">Add your first memory <Icon name="arrow" size={16} /></button></div>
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

          <footer className="page-footer"><span>FOR ALL THE VERSIONS OF YOU. <strong>✳</strong></span><span><span className="footer-dot" /> Your memories stay on this device</span></footer>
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
                <span>{form.file ? "Saved privately on this device" : "Or choose a file · up to 25 MB"}</span>
                <input ref={fileInput} type="file" accept="image/*,video/*,audio/*,.txt,.md,.pdf" onChange={onFileChange} hidden />
              </button>
              <label className="field-label">Give this moment a name<input autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="A Sunday worth remembering" /></label>
              <label className="field-label">Tell the story<textarea value={form.story} onChange={(event) => setForm({ ...form, story: event.target.value })} placeholder="What happened? What would you like to remember?" rows={3} /></label>
              <div className="form-row">
                <label className="field-label">When<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
                <label className="field-label">Where<input value={form.place} onChange={(event) => setForm({ ...form, place: event.target.value })} placeholder="A place or city" /></label>
              </div>
              <label className="field-label">Who was there?<input value={form.people} onChange={(event) => setForm({ ...form, people: event.target.value })} placeholder="Names, separated by commas" /></label>
              {formError && <p className="form-error" role="alert">{formError}</p>}
              <div className="modal-footer"><span><span className="footer-dot" /> Stays on this device</span><button className="primary-button" disabled={saving} type="submit">{saving ? "Saving..." : "Save this memory"} <Icon name="arrow" size={16} /></button></div>
            </form>
          </section>
        </div>
      )}

      {selectedMemory && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedMemory(null); }}>
          <section className="memory-modal detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-heading">
            <div className="modal-heading"><p className="eyebrow">{selectedMemory.kind.toUpperCase()} · {formatDate(selectedMemory.date)}</p><button className="icon-button" onClick={() => setSelectedMemory(null)} aria-label="Close dialog" type="button"><Icon name="close" /></button></div>
            <h2 id="detail-heading">{selectedMemory.title}</h2>
            {selectedMemory.media && selectedMemory.mediaType?.startsWith("image/") && <MemoryCard memory={selectedMemory} allMemories={memories} onSelect={() => undefined} />}
            {selectedMemory.mediaName && <p className="attached-file"><Icon name="memories" size={16} /> {selectedMemory.mediaName} · saved on this device</p>}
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
