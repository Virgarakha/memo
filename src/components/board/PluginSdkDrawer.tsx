"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { createClient } from "@/lib/supabase/client";
import { generateUuid } from "@/lib/id";
import type { CanvasWidget, WidgetStyle, WorkspacePlugin } from "@/types/memo";
import {
  Code2,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  Puzzle,
  Trash2,
  X,
} from "lucide-react";

interface PluginSdkDrawerProps {
  open: boolean;
  teamId: string;
  boardId: string;
  boardTitle: string;
  activePageId: string;
  userId: string | null;
  authorName: string;
  widgets: CanvasWidget[];
  selectedWidgets: CanvasWidget[];
  canEdit: boolean;
  onInsertWidgets: (widgets: CanvasWidget[], label: string) => void;
  onUpdateSelectionStyle: (patch: Partial<WidgetStyle>) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

interface BuiltinPluginDef {
  id: string;
  name: string;
  description: string;
  badge: string;
  html: string;
}

const BUILTIN_PLUGINS: BuiltinPluginDef[] = [
  {
    id: "builtin-wcag",
    name: "WCAG Contrast Checker",
    description:
      "Inspects the selected widget's fill & text colors live and applies accessible AA/AAA color pairs.",
    badge: "Design",
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:12px;background:#fafaf9;color:#1c1c1e;font-size:12px}
      .card{background:#fff;border:1px solid #e4e4e0;border-radius:10px;padding:10px;margin-bottom:10px}
      .row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}
      .pill{padding:2px 8px;border-radius:999px;font-weight:700;font-size:11px}
      .pass{background:#dcfce7;color:#166534}.fail{background:#fee2e2;color:#991b1b}
      button{width:100%;padding:7px 10px;border-radius:8px;border:1px solid #dededc;background:#fff;font-weight:600;font-size:11.5px;cursor:pointer;margin-top:5px}
      button:hover{background:#eef2ff;border-color:#3859ff;color:#3859ff}
    </style></head><body>
      <div class="card">
        <div class="row"><strong>Selected Object</strong><span id="badge" class="pill pass">—</span></div>
        <div id="info" style="color:#63656e;font-size:11px">Select any sticky or shape on the canvas...</div>
      </div>
      <div class="card">
        <strong style="display:block;margin-bottom:6px">1-Click Accessible Pairs (AAA)</strong>
        <button onclick="applyPair('#191812','#ffffff')">Ink Dark (#191812 / #fff)</button>
        <button onclick="applyPair('#fff9b1','#1c1c1e')">Memo Sticky (#fff9b1 / #1c1c1e)</button>
        <button onclick="applyPair('#eef2ff','#1e3a8a')">Cobalt Soft (#eef2ff / #1e3a8a)</button>
        <button onclick="applyPair('#ecfdf5','#065f46')">Mint Soft (#ecfdf5 / #065f46)</button>
      </div>
      <script>
        function hexToRgb(h){if(!h||h[0]!=='#')return [255,255,255];const s=h.length===4?h[1]+h[1]+h[2]+h[2]+h[3]+h[3]:h.slice(1,7);const n=parseInt(s,16);return [(n>>16)&255,(n>>8)&255,n&255]}
        function lum([r,g,b]){const a=[r,g,b].map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)});return a[0]*0.2126+a[1]*0.7152+a[2]*0.0722}
        function ratio(c1,c2){const l1=lum(hexToRgb(c1)),l2=lum(hexToRgb(c2));return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05)}
        function render(sel){
          const b=document.getElementById('badge'), info=document.getElementById('info');
          if(!sel||!sel.length){b.textContent='No selection';b.className='pill';info.textContent='Click a sticky or shape on the board.';return;}
          const w=sel[0], fill=w.style?.fill||'#ffffff', txt=w.style?.textColor||'#1c1c1e';
          const r=ratio(fill,txt);
          b.textContent=r.toFixed(2)+':1 '+(r>=7?'AAA':r>=4.5?'AA':'Fail');
          b.className='pill '+(r>=4.5?'pass':'fail');
          info.textContent=w.type.toUpperCase()+' · Fill '+fill+' · Text '+txt;
        }
        function applyPair(fill,textColor){
          window.parent.postMessage({protocol:'memo-plugin-v1',action:'updateSelectionStyle',payload:{fill,textColor}},'*');
        }
        window.addEventListener('message',(e)=>{if(e.data?.protocol==='memo-plugin-v1'&&e.data.event==='selection'){render(e.data.payload)}});
        window.parent.postMessage({protocol:'memo-plugin-v1',action:'getSelection'},'*');
      </script></body></html>`,
  },
  {
    id: "builtin-linter",
    name: "Board Hygiene Linter",
    description:
      "Audits empty stickies, untitled frames, and object density across your current board page.",
    badge: "Audit",
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:12px;background:#fafaf9;color:#1c1c1e;font-size:12px}
      .stat{display:flex;justify-content:space-between;padding:7px 10px;background:#fff;border:1px solid #e4e4e0;border-radius:8px;margin-bottom:6px}
      button{width:100%;padding:8px;border-radius:8px;border:none;background:#3859ff;color:#fff;font-weight:600;cursor:pointer;margin-top:8px}
    </style></head><body>
      <div id="stats">Scanning board...</div>
      <button onclick="dropReport()">Drop Audit Sticky on Canvas</button>
      <script>
        let summary={total:0,emptyStickies:0,frames:0,locked:0};
        window.addEventListener('message',(e)=>{
          if(e.data?.protocol==='memo-plugin-v1'&&e.data.event==='boardSummary'){
            summary=e.data.payload;
            document.getElementById('stats').innerHTML=
              '<div class="stat"><span>Total Objects</span><strong>'+summary.total+'</strong></div>'+
              '<div class="stat"><span>Frames / Slides</span><strong>'+summary.frames+'</strong></div>'+
              '<div class="stat"><span>Empty Stickies</span><strong>'+summary.emptyStickies+'</strong></div>'+
              '<div class="stat"><span>Locked Objects</span><strong>'+summary.locked+'</strong></div>';
          }
        });
        function dropReport(){
          const text='Board Audit Report\\n• Objects: '+summary.total+'\\n• Frames: '+summary.frames+'\\n• Empty stickies: '+summary.emptyStickies+'\\n• Locked: '+summary.locked;
          window.parent.postMessage({protocol:'memo-plugin-v1',action:'createWidgets',payload:[{type:'sticky',width:240,height:190,content:text,style:{fill:'#dcfce7',textColor:'#065f46'}}]},'*');
        }
        window.parent.postMessage({protocol:'memo-plugin-v1',action:'getBoardSummary'},'*');
      </script></body></html>`,
  },
  {
    id: "builtin-stories",
    name: "Agile User Story Generator",
    description:
      "Quickly stamp formatted User Stories, Acceptance Criteria, or Persona cards onto the canvas.",
    badge: "Agile",
    html: `<!doctype html><html><head><meta charset="utf-8"><style>
      body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:12px;background:#fafaf9;color:#1c1c1e;font-size:12px}
      input,select{width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;border:1px solid #dededc;margin-bottom:8px;font-size:12px}
      button{width:100%;padding:8px;border-radius:8px;border:none;background:#3859ff;color:#fff;font-weight:600;cursor:pointer}
    </style></head><body>
      <label style="font-weight:600;display:block;margin-bottom:4px">Role (As a...)</label>
      <input id="role" value="Product Manager" />
      <label style="font-weight:600;display:block;margin-bottom:4px">Goal (I want to...)</label>
      <input id="goal" value="sync roadmap tasks to GitHub" />
      <label style="font-weight:600;display:block;margin-bottom:4px">Color</label>
      <select id="color"><option value="#fff9b1">Yellow Sticky</option><option value="#dbeafe">Sky Blue</option><option value="#dcfce7">Mint Green</option><option value="#fce7f3">Rose Pink</option></select>
      <button onclick="insertStory()">+ Insert Story Card</button>
      <script>
        function insertStory(){
          const r=document.getElementById('role').value.trim()||'User';
          const g=document.getElementById('goal').value.trim()||'complete my workflow faster';
          const c=document.getElementById('color').value;
          window.parent.postMessage({protocol:'memo-plugin-v1',action:'createWidgets',payload:[{type:'sticky',width:250,height:190,content:'As a '+r+',\\nI want to '+g+'\\nso that the team ships faster.\\n\\n[ ] Acceptance Criteria',style:{fill:c,textColor:'#1c1c1e'}}]},'*');
        }
      </script></body></html>`,
  },
];

export default function PluginSdkDrawer({
  open,
  teamId,
  boardId,
  boardTitle,
  activePageId,
  userId,
  authorName,
  widgets,
  selectedWidgets,
  canEdit,
  onInsertWidgets,
  onUpdateSelectionStyle,
  onNotify,
  onClose,
}: PluginSdkDrawerProps) {
  const supabase = useMemo(() => createClient(), []);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [customPlugins, setCustomPlugins] = useState<WorkspacePlugin[]>([]);
  const [loading, setLoading] = useState(false);
  const [activePluginId, setActivePluginId] = useState<string>(
    BUILTIN_PLUGINS[0].id
  );
  const [showInstallForm, setShowInstallForm] = useState(false);

  // Install form state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [manifestUrl, setManifestUrl] = useState("");
  const [htmlSource, setHtmlSource] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !teamId) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      const { data } = await supabase
        .from("workspace_plugins")
        .select("*")
        .eq("team_id", teamId)
        .order("created_at", { ascending: false });
      if (!cancelled) {
        setCustomPlugins((data as WorkspacePlugin[] | null) ?? []);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [open, teamId, supabase]);

  const boardSummary = useMemo(
    () => ({
      boardId,
      boardTitle,
      total: widgets.length,
      frames: widgets.filter((w) => w.type === "frame").length,
      emptyStickies: widgets.filter(
        (w) => w.type === "sticky" && !(w.content || "").trim()
      ).length,
      locked: widgets.filter((w) => w.is_locked).length,
    }),
    [boardId, boardTitle, widgets]
  );

  // Push live selection + board summary to active plugin iframe
  useEffect(() => {
    if (!open) return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        protocol: "memo-plugin-v1",
        event: "selection",
        payload: selectedWidgets.map((w) => ({
          id: w.id,
          type: w.type,
          content: w.content,
          style: w.style,
        })),
      },
      "*"
    );
    win.postMessage(
      {
        protocol: "memo-plugin-v1",
        event: "boardSummary",
        payload: boardSummary,
      },
      "*"
    );
  }, [open, selectedWidgets, boardSummary, activePluginId]);

  // Listen for postMessage SDK calls from the sandboxed plugin iframe
  useEffect(() => {
    if (!open) return;
    function onMessage(ev: MessageEvent) {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      const data = ev.data as {
        protocol?: string;
        action?: string;
        payload?: unknown;
      };
      if (!data || data.protocol !== "memo-plugin-v1") return;

      if (data.action === "getSelection") {
        iframeRef.current?.contentWindow?.postMessage(
          {
            protocol: "memo-plugin-v1",
            event: "selection",
            payload: selectedWidgets.map((w) => ({
              id: w.id,
              type: w.type,
              content: w.content,
              style: w.style,
            })),
          },
          "*"
        );
        return;
      }

      if (data.action === "getBoardSummary") {
        iframeRef.current?.contentWindow?.postMessage(
          {
            protocol: "memo-plugin-v1",
            event: "boardSummary",
            payload: boardSummary,
          },
          "*"
        );
        return;
      }

      if (data.action === "updateSelectionStyle" && canEdit) {
        if (data.payload && typeof data.payload === "object") {
          onUpdateSelectionStyle(data.payload as Partial<WidgetStyle>);
          onNotify("Plugin updated selection style ✓");
        }
        return;
      }

      if (
        data.action === "createWidgets" &&
        canEdit &&
        Array.isArray(data.payload)
      ) {
        const items: CanvasWidget[] = data.payload
          .slice(0, 10)
          .map((raw, idx) => {
            const r = (raw ?? {}) as Record<string, unknown>;
            const allowedType =
              r.type === "shape" || r.type === "text" ? r.type : "sticky";
            return {
              id: generateUuid(),
              board_id: boardId,
              page_id: activePageId,
              parent_frame_id: null,
              type: allowedType,
              x: idx * 260,
              y: 0,
              width: typeof r.width === "number" ? r.width : 230,
              height: typeof r.height === "number" ? r.height : 180,
              rotation: 0,
              z_index: idx + 1,
              content: typeof r.content === "string" ? r.content : "Plugin Item",
              style:
                r.style && typeof r.style === "object"
                  ? (r.style as WidgetStyle)
                  : { fill: "#fff9b1", textColor: "#1c1c1e" },
              is_locked: false,
              created_by: userId,
              author_name: authorName,
            };
          });
        if (items.length > 0) {
          onInsertWidgets(items, `Plugin added ${items.length} item(s)`);
        }
      }
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [
    open,
    selectedWidgets,
    boardSummary,
    canEdit,
    boardId,
    activePageId,
    userId,
    authorName,
    onInsertWidgets,
    onUpdateSelectionStyle,
    onNotify,
  ]);

  async function handleInstallCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || (!manifestUrl.trim() && !htmlSource.trim()) || saving) {
      return;
    }
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from("workspace_plugins")
        .insert({
          team_id: teamId,
          name: name.trim().slice(0, 48),
          description: description.trim().slice(0, 140),
          manifest_url: manifestUrl.trim(),
          html_source: htmlSource.trim() || null,
          created_by: userId,
        })
        .select("*")
        .single();

      if (error || !data) {
        onNotify(error?.message || "Failed to install plugin");
        return;
      }
      const created = data as WorkspacePlugin;
      setCustomPlugins((prev) => [created, ...prev]);
      setActivePluginId(created.id);
      setShowInstallForm(false);
      setName("");
      setDescription("");
      setManifestUrl("");
      setHtmlSource("");
      onNotify(`Installed plugin "${created.name}" ✓`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteCustom(id: string) {
    await supabase.from("workspace_plugins").delete().eq("id", id);
    setCustomPlugins((prev) => prev.filter((p) => p.id !== id));
    if (activePluginId === id) setActivePluginId(BUILTIN_PLUGINS[0].id);
  }

  if (!open) return null;

  const activeBuiltin = BUILTIN_PLUGINS.find((p) => p.id === activePluginId);
  const activeCustom = customPlugins.find((p) => p.id === activePluginId);

  return (
    <motion.aside
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.16 }}
      className="fixed right-2 sm:right-3 top-14 sm:top-16 bottom-3 z-40 w-[calc(100vw-16px)] sm:w-[360px] rounded-2xl bg-white border border-[#e4e4e0] shadow-2xl flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#ecece9] bg-[#fafaf9] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Puzzle className="w-4 h-4 text-[#3859ff] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-bold text-[#1c1c1e] truncate">
              Canvas Plugin SDK
            </h3>
            <p className="text-[10.5px] text-[#6d7078] truncate">
              postMessage bridge (`memo-plugin-v1`)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setShowInstallForm((v) => !v)}
            className="h-7 px-2 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#3859ff] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            <span>{showInstallForm ? "Apps" : "Install"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Plugins"
            className="w-7 h-7 rounded-lg hover:bg-[#ecece9] flex items-center justify-center text-[#555861] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showInstallForm ? (
        <form
          onSubmit={(e) => void handleInstallCustom(e)}
          className="flex-1 overflow-y-auto p-4 space-y-3 text-[12px]"
        >
          <p className="text-[#555861] leading-relaxed">
            Install an external HTTPS iframe plugin or paste inline HTML/JS
            using <code>window.parent.postMessage(&#123; protocol: &quot;memo-plugin-v1&quot;, ... &#125;)</code>.
          </p>
          <div>
            <label className="block font-semibold text-[#1c1c1e] mb-1">
              Plugin Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sprint Capacity Calculator"
              className="w-full h-9 px-3 rounded-lg border border-[#dededc] focus:outline-none focus:border-[#3859ff]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1c1c1e] mb-1">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary..."
              className="w-full h-9 px-3 rounded-lg border border-[#dededc] focus:outline-none focus:border-[#3859ff]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1c1c1e] mb-1">
              External Plugin URL (optional)
            </label>
            <input
              type="url"
              value={manifestUrl}
              onChange={(e) => setManifestUrl(e.target.value)}
              placeholder="https://my-plugin.vercel.app"
              className="w-full h-9 px-3 rounded-lg border border-[#dededc] focus:outline-none focus:border-[#3859ff]"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1c1c1e] mb-1">
              Or Inline HTML / JS Mini-App
            </label>
            <textarea
              rows={6}
              value={htmlSource}
              onChange={(e) => setHtmlSource(e.target.value)}
              placeholder="<!doctype html><html>...</html>"
              className="w-full p-2.5 rounded-lg border border-[#dededc] font-mono text-[11px] focus:outline-none focus:border-[#3859ff]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full h-9 rounded-lg bg-[#3859ff] hover:bg-[#314cd9] disabled:opacity-50 text-white font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Code2 className="w-3.5 h-3.5" />
            )}
            <span>Save &amp; Run Plugin</span>
          </button>
        </form>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Plugin Picker Pills */}
          <div className="p-2.5 border-b border-[#ecece9] flex items-center gap-1.5 overflow-x-auto shrink-0">
            {BUILTIN_PLUGINS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setActivePluginId(p.id)}
                className={`h-7 px-2.5 rounded-lg text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  activePluginId === p.id
                    ? "bg-[#1c1c1e] text-white"
                    : "bg-[#f3f3f0] text-[#555861] hover:text-[#1c1c1e]"
                }`}
              >
                {p.name}
              </button>
            ))}
            {customPlugins.map((p) => (
              <div
                key={p.id}
                className="inline-flex items-center rounded-lg overflow-hidden shrink-0"
              >
                <button
                  type="button"
                  onClick={() => setActivePluginId(p.id)}
                  className={`h-7 px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition cursor-pointer ${
                    activePluginId === p.id
                      ? "bg-[#3859ff] text-white"
                      : "bg-[#eef2ff] text-[#3859ff]"
                  }`}
                >
                  {p.name}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteCustom(p.id)}
                  title="Uninstall plugin"
                  className="h-7 w-6 bg-[#eef2ff] hover:bg-rose-100 text-rose-500 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8e8e93]" />}
          </div>

          {/* Active Plugin Meta */}
          <div className="px-3.5 py-2 border-b border-[#f2f2ef] bg-[#fcfcfb] flex items-center justify-between gap-2 text-[11px] text-[#63656e]">
            <span className="truncate">
              {activeBuiltin?.description ||
                activeCustom?.description ||
                "Sandboxed plugin running via Memo SDK"}
            </span>
            {activeCustom?.manifest_url && (
              <a
                href={activeCustom.manifest_url}
                target="_blank"
                rel="noreferrer"
                className="text-[#3859ff] shrink-0"
                title="Open external plugin"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Sandboxed Plugin Iframe Host */}
          <div className="flex-1 bg-[#fafaf9] relative">
            {activeBuiltin ? (
              <iframe
                key={activeBuiltin.id}
                ref={iframeRef}
                title={activeBuiltin.name}
                sandbox="allow-scripts"
                srcDoc={activeBuiltin.html}
                className="w-full h-full border-0"
              />
            ) : activeCustom ? (
              <iframe
                key={activeCustom.id}
                ref={iframeRef}
                title={activeCustom.name}
                sandbox="allow-scripts allow-forms"
                src={
                  activeCustom.html_source
                    ? undefined
                    : activeCustom.manifest_url
                }
                srcDoc={activeCustom.html_source || undefined}
                className="w-full h-full border-0"
              />
            ) : (
              <div className="p-6 text-center text-xs text-[#8e8e93] flex flex-col items-center gap-2">
                <Play className="w-6 h-6" />
                <span>Select a plugin above to run it.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </motion.aside>
  );
}
