// Imported verbatim from the Claude Design project "Vue.js note management apps".
// REFERENCE ONLY — do not compile. Build target is Vue 3 + plain JS (see ../plan.md).
// This React/TSX file is the source of truth for the app's look and behaviour,
// to be translated into Vue SFCs. Applied tweaks (forest theme, scale, widths,
// editor container, etc.) live in design/config.md and override the values here.
import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Plus, Search, Tag, Trash2, Archive, Star,
  Hash, FileText, Menu, X, ChevronDown,
  Clock, AlignLeft, Sparkles, BookOpen,
} from "lucide-react";

interface Note {
  id: string;
  title: string;
  body: string;
  tags: string[];
  starred: boolean;
  archived: boolean;
  createdAt: Date;
  updatedAt: Date;
  gradient: string;
  accentFrom: string;
  accentTo: string;
}

const NOTE_GRADIENTS = [
  { gradient: "from-violet-400/30 via-purple-300/20 to-fuchsia-400/20", accentFrom: "#8b5cf6", accentTo: "#d946ef" },
  { gradient: "from-blue-400/30 via-cyan-300/20 to-teal-400/20",        accentFrom: "#3b82f6", accentTo: "#14b8a6" },
  { gradient: "from-rose-400/30 via-pink-300/20 to-orange-400/20",      accentFrom: "#f43f5e", accentTo: "#f97316" },
  { gradient: "from-emerald-400/30 via-green-300/20 to-lime-400/20",    accentFrom: "#10b981", accentTo: "#84cc16" },
  { gradient: "from-amber-400/30 via-yellow-300/20 to-orange-400/20",   accentFrom: "#f59e0b", accentTo: "#f97316" },
];

const SAMPLE_NOTES: Note[] = [
  {
    id: "1", title: "On the nature of attention",
    body: "What we attend to shapes what we become. Every sustained focus is a small act of becoming — a choice, repeated daily, about who we are constructing.\n\nSimone Weil wrote that attention is the rarest and purest form of generosity. The notebook is an extension of memory. Writing is not recording; it is thinking made visible.",
    tags: ["philosophy", "writing"], starred: true, archived: false,
    createdAt: new Date("2026-07-20T09:14:00"), updatedAt: new Date("2026-07-24T16:40:00"),
    ...NOTE_GRADIENTS[0],
  },
  {
    id: "2", title: "Research: Archival typography systems",
    body: "MoMA catalog from 1941 uses a strict grid with Bodoni for display and a narrow grotesque for captions. The negative space does as much work as the type.\n\nKey findings:\n— 9-column modular grid\n— 18pt leading for body text\n— Section numbers in tabular lining figures",
    tags: ["design", "typography", "research"], starred: false, archived: false,
    createdAt: new Date("2026-07-18T14:02:00"), updatedAt: new Date("2026-07-22T11:15:00"),
    ...NOTE_GRADIENTS[1],
  },
  {
    id: "3", title: "Weekly review — 21 July",
    body: "Done this week:\n— Finished the brand identity proposal for Halcyon\n— Read the first 120 pages of The Periodic Table by Levi\n— Started learning Portuguese (streak: 12 days)\n\nCarried forward:\n— Follow up with Marcus about the Berlin project",
    tags: ["review", "personal"], starred: false, archived: false,
    createdAt: new Date("2026-07-21T08:00:00"), updatedAt: new Date("2026-07-21T20:30:00"),
    ...NOTE_GRADIENTS[2],
  },
  {
    id: "4", title: "Book notes: The Periodic Table",
    body: "Primo Levi uses the elements as a taxonomy for memory. Each chapter names a substance, then digresses into a story that the element catalyzes. It is not a memoir in the conventional sense — more like a laboratory notebook of the self.",
    tags: ["reading", "literature"], starred: true, archived: false,
    createdAt: new Date("2026-07-15T21:30:00"), updatedAt: new Date("2026-07-23T19:10:00"),
    ...NOTE_GRADIENTS[3],
  },
  {
    id: "5", title: "Studio renovation measurements",
    body: "North wall: 3.4m × 2.6m\nEast wall: 2.1m × 2.6m\n\nElectrician visit scheduled 14 March. Confirm panel load before adding circuit.",
    tags: ["home", "projects"], starred: false, archived: true,
    createdAt: new Date("2026-03-10T10:00:00"), updatedAt: new Date("2026-03-14T15:00:00"),
    ...NOTE_GRADIENTS[4],
  },
];

function formatDate(d: Date) {
  const diff = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  if (diff < 7) return `${diff}d ago`;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
function formatTs(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

type View = "all" | "starred" | "archived";

/* ─── Neumorphic input shell ─── */
function NeuInput({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`rounded-2xl bg-white/60 backdrop-blur-sm ${className}`}
      style={{
        boxShadow: "inset 3px 3px 8px rgba(103,80,232,0.08), inset -2px -2px 6px rgba(255,255,255,0.9), 0 1px 3px rgba(103,80,232,0.06)",
      }}
    >
      {children}
    </div>
  );
}

/* ─── Glass panel ─── */
function Glass({ children, className = "", style = {} }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`backdrop-blur-xl bg-white/55 border border-white/70 ${className}`}
      style={{ boxShadow: "0 8px 32px rgba(103,80,232,0.10), 0 1px 0 rgba(255,255,255,0.8) inset", ...style }}
    >
      {children}
    </div>
  );
}

export default function App() {
  const [notes, setNotes] = useState<Note[]>(SAMPLE_NOTES);
  const [selectedId, setSelectedId] = useState<string | null>("1");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<View>("all");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [tagsExpanded, setTagsExpanded] = useState(true);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  const selected = notes.find((n) => n.id === selectedId) ?? null;
  const allTags = Array.from(new Set(notes.flatMap((n) => n.tags))).sort();

  const filtered = notes.filter((n) => {
    if (view === "starred" && !n.starred) return false;
    if (view === "archived" && !n.archived) return false;
    if (view === "all" && n.archived) return false;
    if (tagFilter && !n.tags.includes(tagFilter)) return false;
    if (search) {
      const q = search.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    }
    return true;
  });

  const updateNote = useCallback((id: string, patch: Partial<Note>) => {
    setNotes((prev) => prev.map((n) => n.id === id ? { ...n, ...patch, updatedAt: new Date() } : n));
  }, []);

  const createNote = () => {
    const id = Date.now().toString();
    const g = NOTE_GRADIENTS[Math.floor(Math.random() * NOTE_GRADIENTS.length)];
    setNotes((prev) => [{ id, title: "Untitled", body: "", tags: [], starred: false, archived: false, createdAt: new Date(), updatedAt: new Date(), ...g }, ...prev]);
    setSelectedId(id);
    setView("all");
    setTimeout(() => titleRef.current?.focus(), 80);
  };

  const deleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (selectedId === id) {
      const rest = notes.filter((n) => n.id !== id);
      setSelectedId(rest[0]?.id ?? null);
    }
  };

  useEffect(() => {
    if (editorRef.current) {
      editorRef.current.style.height = "auto";
      editorRef.current.style.height = editorRef.current.scrollHeight + "px";
    }
  }, [selectedId]);

  const wordCount = selected?.body.split(/\s+/).filter(Boolean).length ?? 0;

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: "'Inter', sans-serif", background: "linear-gradient(135deg, #e8eaf6 0%, #f3e8ff 30%, #fce7f3 55%, #e0f2fe 80%, #ecfdf5 100%)" }}>

      {/* ── Animated mesh blobs ── */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{ scale: [1, 1.15, 1], x: [0, 30, 0], y: [0, -20, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full bg-violet-300/25 blur-[80px]"
        />
        <motion.div
          animate={{ scale: [1, 1.2, 1], x: [0, -40, 0], y: [0, 30, 0] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 4 }}
          className="absolute top-1/3 -right-20 w-[400px] h-[400px] rounded-full bg-pink-300/20 blur-[80px]"
        />
        <motion.div
          animate={{ scale: [1, 1.1, 1], x: [0, 20, 0], y: [0, -30, 0] }}
          transition={{ duration: 26, repeat: Infinity, ease: "easeInOut", delay: 8 }}
          className="absolute -bottom-20 left-1/3 w-[360px] h-[360px] rounded-full bg-cyan-300/20 blur-[80px]"
        />
        <motion.div
          animate={{ scale: [1, 1.18, 1], x: [0, -20, 0], y: [0, 20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut", delay: 12 }}
          className="absolute bottom-1/4 left-10 w-[280px] h-[280px] rounded-full bg-emerald-300/15 blur-[70px]"
        />
      </div>

      {/* ── Sidebar ── */}
      <motion.aside
        animate={{ width: sidebarOpen ? 230 : 0 }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        className="flex flex-col shrink-0 overflow-hidden relative z-20"
        style={{
          background: "rgba(255,255,255,0.52)",
          backdropFilter: "blur(20px) saturate(180%)",
          WebkitBackdropFilter: "blur(20px) saturate(180%)",
          borderRight: "1px solid rgba(255,255,255,0.75)",
          boxShadow: "4px 0 24px rgba(103,80,232,0.08)",
        }}
      >
        <div className="w-[230px] flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center gap-3 px-5 pt-6 pb-5">
            <motion.div
              whileHover={{ rotate: 15, scale: 1.1 }}
              transition={{ type: "spring", stiffness: 300 }}
              className="w-8 h-8 rounded-xl flex items-center justify-center shadow-lg"
              style={{ background: "linear-gradient(135deg, #6750e8, #e8509a)", boxShadow: "0 4px 16px rgba(103,80,232,0.4)" }}
            >
              <Sparkles size={14} className="text-white" />
            </motion.div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-foreground">Marginalia</div>
              <div className="text-xs text-muted-foreground">{notes.filter(n => !n.archived).length} notes</div>
            </div>
          </div>

          {/* New Note */}
          <div className="px-4 pb-5">
            <motion.button
              onClick={createNote}
              whileHover={{ scale: 1.03, y: -1 }}
              whileTap={{ scale: 0.96 }}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-2xl text-white transition-shadow"
              style={{
                background: "linear-gradient(135deg, #6750e8 0%, #e8509a 100%)",
                boxShadow: "0 4px 20px rgba(103,80,232,0.35), 0 1px 0 rgba(255,255,255,0.2) inset",
              }}
            >
              <Plus size={15} strokeWidth={2.5} />
              New note
            </motion.button>
          </div>

          {/* Nav */}
          <nav className="flex flex-col gap-1 px-3">
            {([
              { id: "all" as View, label: "All notes",  icon: AlignLeft },
              { id: "starred" as View, label: "Starred", icon: Star },
              { id: "archived" as View, label: "Archive", icon: Archive },
            ] as { id: View; label: string; icon: React.ElementType }[]).map(({ id, label, icon: Icon }) => {
              const count = notes.filter(n =>
                id === "all" ? !n.archived : id === "starred" ? n.starred && !n.archived : n.archived
              ).length;
              const active = view === id;
              return (
                <motion.button
                  key={id}
                  onClick={() => { setView(id); setTagFilter(null); }}
                  whileHover={{ x: 3 }}
                  transition={{ duration: 0.15 }}
                  className={`flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-xl transition-all relative ${active ? "text-foreground font-semibold" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-pill"
                      className="absolute inset-0 rounded-xl"
                      style={{
                        background: "rgba(103,80,232,0.1)",
                        boxShadow: "inset 2px 2px 5px rgba(103,80,232,0.08), inset -1px -1px 4px rgba(255,255,255,0.8)",
                        border: "1px solid rgba(103,80,232,0.12)",
                      }}
                      transition={{ duration: 0.22, ease: [0.4,0,0.2,1] }}
                    />
                  )}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10 flex-1 text-left">{label}</span>
                  <motion.span
                    key={count}
                    initial={{ scale: 1.3, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="relative z-10 text-xs font-medium px-1.5 py-0.5 rounded-lg"
                    style={{ background: active ? "rgba(103,80,232,0.12)" : "rgba(0,0,0,0.05)", color: active ? "#6750e8" : "#7b7897" }}
                  >
                    {count}
                  </motion.span>
                </motion.button>
              );
            })}
          </nav>

          {/* Tags */}
          <div className="mt-5 px-3">
            <button
              onClick={() => setTagsExpanded(v => !v)}
              className="flex items-center gap-1.5 w-full px-3 py-2 text-xs font-bold tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
            >
              <motion.span animate={{ rotate: tagsExpanded ? 0 : -90 }} transition={{ duration: 0.2 }}>
                <ChevronDown size={11} />
              </motion.span>
              Tags
            </button>
            <AnimatePresence>
              {tagsExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22 }}
                  className="flex flex-col gap-0.5 overflow-hidden"
                >
                  {allTags.map((tag, i) => (
                    <motion.button
                      key={tag}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
                      whileHover={{ x: 3 }}
                      className={`flex items-center gap-2 px-3 py-2 text-sm rounded-xl transition-all ${tagFilter === tag ? "font-medium" : "text-muted-foreground hover:text-foreground"}`}
                      style={tagFilter === tag ? {
                        background: "rgba(103,80,232,0.08)",
                        color: "#6750e8",
                        boxShadow: "inset 1px 1px 4px rgba(103,80,232,0.06)",
                      } : {}}
                    >
                      <Hash size={11} />
                      <span>{tag}</span>
                    </motion.button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom decoration */}
          <div className="mt-auto px-5 pb-6 pt-4">
            <div className="h-px w-full rounded-full" style={{ background: "linear-gradient(90deg, transparent, rgba(103,80,232,0.2), transparent)" }} />
            <div className="mt-4 flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: "linear-gradient(135deg,#6750e8,#e8509a)" }}>E</div>
              <div>
                <div className="text-xs font-medium text-foreground">Eleanor Park</div>
                <div className="text-xs text-muted-foreground">Free plan</div>
              </div>
            </div>
          </div>
        </div>
      </motion.aside>

      {/* ── Note List ── */}
      <Glass className="flex flex-col w-72 shrink-0 overflow-hidden relative z-10 rounded-none border-y-0 border-l-0">
        {/* Header */}
        <div className="flex items-center gap-2 px-4 pt-5 pb-3 shrink-0">
          <motion.button
            onClick={() => setSidebarOpen(v => !v)}
            whileHover={{ scale: 1.1, rotate: 5 }}
            whileTap={{ scale: 0.9 }}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground transition-colors"
            style={{ background: "rgba(255,255,255,0.6)", boxShadow: "2px 2px 6px rgba(103,80,232,0.08), -1px -1px 4px rgba(255,255,255,0.9)" }}
          >
            <Menu size={14} />
          </motion.button>
          <NeuInput className="flex-1 flex items-center gap-2 px-3 py-2">
            <Search size={13} className="text-muted-foreground shrink-0" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search…"
              className="bg-transparent text-sm outline-none w-full placeholder:text-muted-foreground/60 text-foreground"
            />
          </NeuInput>
        </div>

        <div className="px-5 pb-2 shrink-0 flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full" style={{ background: "linear-gradient(135deg,#6750e8,#e8509a)" }} />
          <span className="text-xs text-muted-foreground">
            {filtered.length} note{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* List */}
        <ul className="flex-1 overflow-y-auto px-3 pb-3 space-y-1.5 [&::-webkit-scrollbar]:hidden">
          <AnimatePresence mode="popLayout">
            {filtered.length === 0 ? (
              <motion.li initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-16 text-center">
                <BookOpen size={28} className="mx-auto mb-3 text-muted-foreground/40" strokeWidth={1.5} />
                <p className="text-sm text-muted-foreground">No notes found</p>
              </motion.li>
            ) : (
              filtered.map((note, i) => {
                const active = selectedId === note.id;
                return (
                  <motion.li
                    key={note.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -24, scale: 0.94 }}
                    transition={{ duration: 0.2, delay: i * 0.025 }}
                  >
                    <motion.button
                      onClick={() => setSelectedId(note.id)}
                      whileHover={{ scale: 1.015, y: -1 }}
                      whileTap={{ scale: 0.98 }}
                      className={`w-full text-left px-3.5 py-3 rounded-2xl transition-all relative overflow-hidden`}
                      style={active ? {
                        background: `linear-gradient(135deg, rgba(255,255,255,0.9), rgba(255,255,255,0.7))`,
                        boxShadow: `0 8px 24px rgba(103,80,232,0.18), 0 2px 6px rgba(103,80,232,0.1), 0 1px 0 rgba(255,255,255,0.9) inset`,
                        border: "1px solid rgba(255,255,255,0.85)",
                      } : {
                        background: "rgba(255,255,255,0.35)",
                        border: "1px solid rgba(255,255,255,0.5)",
                        boxShadow: "0 2px 8px rgba(103,80,232,0.05)",
                      }}
                    >
                      {/* Gradient accent strip */}
                      {active && (
                        <motion.div
                          layoutId="note-accent"
                          className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl bg-gradient-to-b ${note.gradient.split(" ")[0].replace("/30","").replace("from-","from-")} to-${note.accentTo}`}
                          style={{ background: `linear-gradient(180deg, ${note.accentFrom}, ${note.accentTo})` }}
                        />
                      )}
                      <div className="flex items-start justify-between gap-2 mb-1 pl-1">
                        <span className="text-sm font-semibold leading-snug line-clamp-1 text-foreground">
                          {note.title}
                        </span>
                        {note.starred && (
                          <motion.div animate={{ rotate: [0, 15, 0] }} transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}>
                            <Star size={11} className="text-amber-400 fill-amber-400 shrink-0 mt-0.5" />
                          </motion.div>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-2.5 pl-1">
                        {note.body}
                      </p>
                      <div className="flex items-center gap-2 pl-1">
                        <Clock size={10} className="text-muted-foreground/40" />
                        <span className="text-xs text-muted-foreground/60">{formatDate(note.updatedAt)}</span>
                        <div className="flex gap-1 ml-auto">
                          {note.tags.slice(0, 2).map(tag => (
                            <span key={tag} className="text-xs px-1.5 py-0.5 rounded-lg font-medium"
                              style={{ background: `${note.accentFrom}15`, color: note.accentFrom, border: `1px solid ${note.accentFrom}25` }}>
                              #{tag}
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.button>
                  </motion.li>
                );
              })
            )}
          </AnimatePresence>
        </ul>
      </Glass>

      {/* ── Editor ── */}
      <main className="flex-1 flex flex-col overflow-hidden relative z-10">
        <AnimatePresence mode="wait">
          {selected ? (
            <motion.div
              key={selected.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
              className="flex flex-col h-full"
            >
              {/* Toolbar */}
              <div
                className="flex items-center justify-between px-8 pt-4 pb-4 shrink-0"
                style={{
                  background: "rgba(255,255,255,0.45)",
                  backdropFilter: "blur(12px)",
                  borderBottom: "1px solid rgba(255,255,255,0.65)",
                  boxShadow: "0 1px 0 rgba(255,255,255,0.6) inset",
                }}
              >
                <div className="flex items-center gap-3">
                  {/* Gradient dot for current note */}
                  <div className="w-3 h-3 rounded-full shadow-md" style={{ background: `linear-gradient(135deg, ${selected.accentFrom}, ${selected.accentTo})`, boxShadow: `0 2px 8px ${selected.accentFrom}50` }} />
                  <span className="text-xs text-muted-foreground">{formatTs(selected.updatedAt)}</span>
                  <span className="text-xs text-muted-foreground/50">·</span>
                  <span className="text-xs text-muted-foreground">{wordCount} words</span>
                </div>
                <div className="flex items-center gap-1">
                  {[
                    {
                      icon: Star, label: selected.starred ? "Unstar" : "Star",
                      action: () => updateNote(selected.id, { starred: !selected.starred }),
                      active: selected.starred, activeClass: "text-amber-500",
                    },
                    {
                      icon: Archive, label: selected.archived ? "Unarchive" : "Archive",
                      action: () => updateNote(selected.id, { archived: !selected.archived }),
                      active: false, activeClass: "",
                    },
                    {
                      icon: Trash2, label: "Delete",
                      action: () => deleteNote(selected.id),
                      active: false, activeClass: "text-red-400",
                    },
                  ].map(({ icon: Icon, label, action, active, activeClass }) => (
                    <motion.button
                      key={label}
                      onClick={action}
                      whileHover={{ scale: 1.15, y: -2 }}
                      whileTap={{ scale: 0.88 }}
                      title={label}
                      className={`p-2.5 rounded-xl text-muted-foreground transition-colors ${active ? activeClass : `hover:${activeClass || "text-foreground"}`}`}
                      style={{ background: "rgba(255,255,255,0.55)", boxShadow: "2px 2px 6px rgba(103,80,232,0.08), -1px -1px 4px rgba(255,255,255,0.9)" }}
                    >
                      <Icon size={14} className={active && label !== "Delete" ? "fill-current" : ""} />
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Writing Area */}
              <div className="flex-1 overflow-y-auto py-10 px-8 md:px-16 lg:px-24 [&::-webkit-scrollbar]:hidden">
                <div className="max-w-2xl mx-auto">
                  {/* Gradient title bar */}
                  <motion.div
                    key={selected.id + "-bar"}
                    initial={{ scaleX: 0 }} animate={{ scaleX: 1 }}
                    transition={{ duration: 0.5, ease: [0.4,0,0.2,1] }}
                    className="h-1 w-20 rounded-full mb-8 origin-left"
                    style={{ background: `linear-gradient(90deg, ${selected.accentFrom}, ${selected.accentTo})`, boxShadow: `0 2px 12px ${selected.accentFrom}50` }}
                  />

                  <input
                    ref={titleRef}
                    value={selected.title}
                    onChange={e => updateNote(selected.id, { title: e.target.value })}
                    placeholder="Untitled"
                    className="w-full bg-transparent text-3xl font-bold outline-none mb-6 placeholder:text-muted-foreground/25 text-foreground tracking-tight"
                  />

                  {/* Neumorphic editor surface */}
                  <NeuInput className="p-5 mb-6">
                    <textarea
                      ref={editorRef}
                      value={selected.body}
                      onChange={e => {
                        updateNote(selected.id, { body: e.target.value });
                        e.currentTarget.style.height = "auto";
                        e.currentTarget.style.height = e.currentTarget.scrollHeight + "px";
                      }}
                      placeholder="Start writing your thoughts…"
                      className="w-full bg-transparent text-base leading-7 outline-none resize-none placeholder:text-muted-foreground/35 min-h-56 text-foreground/90"
                    />
                  </NeuInput>

                  {/* Tags */}
                  <div className="pt-5">
                    <TagEditor
                      tags={selected.tags}
                      allTags={allTags}
                      accentFrom={selected.accentFrom}
                      accentTo={selected.accentTo}
                      onAdd={tag => { if (!selected.tags.includes(tag)) updateNote(selected.id, { tags: [...selected.tags, tag] }); }}
                      onRemove={tag => updateNote(selected.id, { tags: selected.tags.filter(t => t !== tag) })}
                    />
                  </div>

                  {/* Footer meta */}
                  <div className="mt-8 flex gap-4 text-xs text-muted-foreground/40">
                    <span>Created {formatTs(selected.createdAt)}</span>
                    <span>·</span>
                    <span>{selected.body.length} chars</span>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex-1 flex flex-col items-center justify-center gap-5"
            >
              <motion.div
                animate={{ y: [0, -6, 0] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-20 h-20 rounded-3xl flex items-center justify-center"
                style={{
                  background: "rgba(255,255,255,0.7)",
                  boxShadow: "6px 6px 18px rgba(103,80,232,0.15), -4px -4px 12px rgba(255,255,255,0.9), 0 0 0 1px rgba(255,255,255,0.6)",
                }}
              >
                <FileText size={28} className="text-muted-foreground/60" strokeWidth={1.5} />
              </motion.div>
              <div className="text-center">
                <p className="text-sm text-muted-foreground mb-4">Select a note or start fresh</p>
                <motion.button
                  onClick={createNote}
                  whileHover={{ scale: 1.06, y: -2 }}
                  whileTap={{ scale: 0.95 }}
                  className="text-sm font-semibold px-5 py-2.5 rounded-2xl text-white"
                  style={{ background: "linear-gradient(135deg,#6750e8,#e8509a)", boxShadow: "0 6px 20px rgba(103,80,232,0.35)" }}
                >
                  Create a note
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function TagEditor({
  tags, allTags, accentFrom, accentTo, onAdd, onRemove,
}: {
  tags: string[]; allTags: string[]; accentFrom: string; accentTo: string;
  onAdd: (t: string) => void; onRemove: (t: string) => void;
}) {
  const [input, setInput] = useState("");
  const [focused, setFocused] = useState(false);

  const suggestions = allTags.filter(t => t.includes(input.toLowerCase()) && !tags.includes(t) && input.length > 0);

  const commit = (tag: string) => {
    const c = tag.trim().toLowerCase().replace(/\s+/g, "-");
    if (c) onAdd(c);
    setInput("");
  };

  return (
    <div>
      <div className="flex items-center gap-2 flex-wrap">
        <Tag size={13} className="text-muted-foreground/50 shrink-0" />
        <AnimatePresence>
          {tags.map(tag => (
            <motion.span
              key={tag}
              layout
              initial={{ opacity: 0, scale: 0.75 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.75 }}
              transition={{ duration: 0.15, type: "spring", stiffness: 400 }}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded-xl group cursor-default"
              style={{
                background: `linear-gradient(135deg, ${accentFrom}15, ${accentTo}10)`,
                color: accentFrom,
                border: `1px solid ${accentFrom}25`,
                boxShadow: `0 2px 8px ${accentFrom}12`,
              }}
            >
              #{tag}
              <button
                onClick={() => onRemove(tag)}
                className="opacity-0 group-hover:opacity-100 hover:text-red-400 transition-all ml-0.5"
              >
                <X size={10} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <div className="relative">
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 160)}
            onKeyDown={e => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(input); } }}
            placeholder="Add tag…"
            className="text-xs bg-transparent outline-none placeholder:text-muted-foreground/35 w-24 text-muted-foreground"
          />
          <AnimatePresence>
            {focused && suggestions.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="absolute top-full left-0 mt-2 z-30 min-w-36 py-2 overflow-hidden rounded-2xl"
                style={{
                  background: "rgba(255,255,255,0.88)",
                  backdropFilter: "blur(16px)",
                  border: "1px solid rgba(255,255,255,0.8)",
                  boxShadow: "0 16px 40px rgba(103,80,232,0.18), 0 2px 8px rgba(103,80,232,0.08)",
                }}
              >
                {suggestions.slice(0, 6).map(s => (
                  <button
                    key={s}
                    onClick={() => commit(s)}
                    className="flex items-center gap-2 w-full text-left px-3.5 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors"
                    style={{ "--hover-bg": "rgba(103,80,232,0.06)" } as React.CSSProperties}
                    onMouseEnter={e => (e.currentTarget.style.background = "rgba(103,80,232,0.06)")}
                    onMouseLeave={e => (e.currentTarget.style.background = "")}
                  >
                    <Hash size={10} style={{ color: accentFrom }} />
                    {s}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
