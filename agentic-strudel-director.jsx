import { useState, useEffect, useRef } from "react";
// ─── STRUDEL BRIDGE ───────────────────────────────────────────────
// POSTs code to localhost:4444 relay server
// Strudel tab polls the relay and evaluates whatever arrives
const RELAY = "http://localhost:4444";
async function sendToStrudel(code) {
  const res = await fetch(`${RELAY}/fire`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code })
  });
  if (!res.ok) throw new Error("Relay error: " + res.status);
  return res.json();
}
async function pingStrudel() {
  try {
    const res = await fetch(`${RELAY}/ping`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch { return false; }
}
function stopStrudel() {
  // Send empty silence patch
  sendToStrudel(`setCps(60/60/4)\n// stopped`).catch(()=>{});
}
// ─── DATA ─────────────────────────────────────────────────────────
const DEFAULT_CHUNKS = [
  {
    id: "intro", name: "Intro — Tape Hiss", energy: 1,
    mood: ["dark","sparse","ambient"], bpm: 65,
    description: "Just reverb, room, a single haunted note.",
    code: `setCps(65/60/4)\n$: note("<c4 ~ ~ ~>*2")\n  .sound("piano")\n  .gain(0.3).room(0.98).delay(0.8)\n  .delaytime(0.75).delayfeedback(0.55)\n  .lpf(600).color("cyan")`
  },
  {
    id: "verse1", name: "Verse — 808 Crawl", energy: 3,
    mood: ["dark","slow","melodic"], bpm: 65,
    description: "808 bass enters. Sparse melody. Memphis minor.",
    code: `setCps(65/60/4)\n$: note("<c2 c2 [c2 bb1] ab1> <g1 g1 [g1 f1] eb1>")\n  .sound("sawtooth").lpf(300).lpq(8)\n  .gain(1.1).room(0.2).color("orange")\n\n$: note("<c4 ~ [bb3 ~] ~ ab3 ~ g3 ~>")\n  .sound("piano").gain(0.4)\n  .room(0.85).delay(0.5)\n  .delaytime(0.75).delayfeedback(0.4)\n  .color("cyan")`
  },
  {
    id: "drums_in", name: "Drums Enter", energy: 5,
    mood: ["rhythmic","dark","building"], bpm: 65,
    description: "808 kit enters. Screwed shuffle.",
    code: `setCps(65/60/4)\n$: sound("bd*2 [bd bd] ~ bd").bank("RolandTR808").gain(1.2).color("red")\n$: sound("~ sd ~ sd").bank("RolandTR808").gain(0.9).color("red")\n$: sound("hh [hh ~] hh [hh hh ~]").bank("RolandTR808").gain(0.5).color("orange")\n\n$: note("<c2 c2 [c2 bb1] ab1> <g1 g1 [g1 f1] eb1>")\n  .sound("sawtooth").lpf(300).lpq(8)\n  .gain(1.1).room(0.2).color("orange")\n\n$: note("<c4 ~ [bb3 ~] ~ ab3 ~ g3 ~>")\n  .sound("piano").gain(0.4).room(0.85)\n  .delay(0.5).delaytime(0.75).delayfeedback(0.4)\n  .color("cyan")`
  },
  {
    id: "chords_rise", name: "Chords Rise", energy: 6,
    mood: ["tense","harmonic","building"], bpm: 65,
    description: "Memphis chord stabs enter over drums and bass.",
    code: `setCps(65/60/4)\n$: sound("bd*2 [bd bd] ~ bd").bank("RolandTR808").gain(1.2).color("red")\n$: sound("~ sd ~ sd").bank("RolandTR808").gain(0.9).color("red")\n$: sound("hh [hh ~] hh [hh hh ~]").bank("RolandTR808").gain(0.5).color("orange")\n\n$: note("<c2 c2 [c2 bb1] ab1> <g1 g1 [g1 f1] eb1>")\n  .sound("sawtooth").lpf(300).lpq(8).gain(1.1).room(0.2).color("orange")\n\nlet dark = chord(\`<Cm Cm Abmaj7 Gm Cm Cm Fm Gsus4>\`)\n$: dark.struct("<x [x ~] ~ x  x [x x ~] ~ x>*2")\n  .voicing().s("square").lpf(900).lpq(3)\n  .gain(0.55).room(0.6).color("purple")`
  },
  {
    id: "drop", name: "The Drop", energy: 9,
    mood: ["dark","heavy","rhythmic","experimental"], bpm: 65,
    description: "Everything in. Full screw.",
    code: `setCps(65/60/4)\n$: sound("bd*2 [bd bd] ~ bd").bank("RolandTR808").gain(1.2).color("red")\n$: sound("~ sd ~ sd").bank("RolandTR808").gain(0.9).color("red")\n$: sound("hh [hh ~] hh [hh hh ~]").bank("RolandTR808").gain(0.5).color("orange")\n$: sound("cp").euclidRot(3,8,1).bank("RolandTR808").gain(0.4).room(0.7).color("pink")\n\n$: note("<c2 c2 [c2 bb1] ab1> <g1 g1 [g1 f1] eb1>")\n  .sound("sawtooth").lpf(300).lpq(8).gain(1.1).room(0.2).color("orange")\n\nlet dark = chord(\`<Cm Cm Abmaj7 Gm Cm Cm Fm Gsus4>\`)\n$: dark.struct("<x [x ~] ~ x  x [x x ~] ~ x>*2")\n  .voicing().s("square").lpf(900).lpq(3).gain(0.55).room(0.6).color("purple")\n$: dark.struct("<x [- x] - x x>*8").voicing().room(.9).color("red")\n\n$: note(\`<c c [c d] b2 b2 b2 [b2 c] a2 a2 a2 [a2 b2] g2 g2 g2 [g2 b2] c>*4\`)\n  .arp("[-2,0,2] 0 [-2,0,2]").euclidRot(5,8,3)\n  .sound("handbells").color("yellow")`
  },
  {
    id: "breakdown", name: "Breakdown", energy: 4,
    mood: ["sparse","dark","ambient","melodic"], bpm: 65,
    description: "Drums drop. Bass and haunted melody only.",
    code: `setCps(65/60/4)\n$: note("<c2 ~ [~ bb1] ~> <g1 ~ [~ f1] ~>")\n  .sound("sawtooth").lpf(200).lpq(12)\n  .gain(0.9).room(0.4).color("orange")\n\n$: note("<c4 ~ ~ ~ bb3 ~ ~ ~ ab3 ~ ~ ~ g3 ~ ~ ~>")\n  .sound("piano").gain(0.35)\n  .room(0.95).delay(0.8)\n  .delaytime(1.0).delayfeedback(0.6)\n  .lpf(700).color("cyan")\n\n$: sound("cp").euclidRot(2,8,3)\n  .bank("RolandTR808").gain(0.25).room(0.9).color("pink")`
  },
  {
    id: "outro", name: "Outro — Dissolve", energy: 1,
    mood: ["ambient","dark","sparse"], bpm: 55,
    description: "BPM drops. Everything dissolves into reverb.",
    code: `setCps(55/60/4)\n$: note("<c4 ~ ~ ~ ~ ~ ~ ~>")\n  .sound("piano").gain(0.2)\n  .room(0.99).delay(0.9)\n  .delaytime(1.5).delayfeedback(0.7)\n  .lpf(400).color("cyan")\n\n$: note("<c2 ~ ~ ~ ~ ~ ~ ~>")\n  .sound("sawtooth").lpf(150).gain(0.5)\n  .room(0.8).color("orange")`
  }
];
const ENERGY_COLOR = (e) => {
  const c = ["#111","#1a0a0a","#2a0a0a","#3a0a0a","#4a1a0a","#5a2a0a","#6a1a1a","#7a0a0a","#8a0000","#aa0000"];
  return c[Math.min(e-1,9)];
};
function EnergyBar({ value, max = 10 }) {
  return (
    <div style={{ display:"flex", gap:2 }}>
      {Array.from({length:max}).map((_,i) => (
        <div key={i} style={{ width:8, height:8, borderRadius:1, background: i<value ? "#cc2200":"#222", border:"1px solid #333" }} />
      ))}
    </div>
  );
}
export default function App() {
  const [chunks, setChunks] = useState(DEFAULT_CHUNKS);
  const [timeline, setTimeline] = useState([]);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [activeChunk, setActiveChunk] = useState(null);
  const [queuedChunk, setQueuedChunk] = useState(null);
  const [arcInput, setArcInput] = useState("Start dark and sparse, build tension through drums and chords, hit a heavy drop, break down, then dissolve into the void.");
  const [isThinking, setIsThinking] = useState(false);
  const [isFiring, setIsFiring] = useState(false);
  const [strudelStatus, setStrudelStatus] = useState("checking");
  const [log, setLog] = useState([]);
  const [editingChunk, setEditingChunk] = useState(null);
  const [editCode, setEditCode] = useState("");
  const logEndRef = useRef(null);
  const addLog = (msg, color = "#888") => setLog(prev => [...prev, { msg, color, id: Date.now() + Math.random() }]);
  useEffect(() => { logEndRef.current?.scrollIntoView({ behavior:"smooth" }); }, [log]);
  // Check strudel connection on mount and periodically
  useEffect(() => {
    const check = async () => {
      const alive = await pingStrudel();
      setStrudelStatus(alive ? "connected" : "disconnected");
    };
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, []);
  const fire = async (code, sectionName) => {
    setIsFiring(true);
    try {
      await sendToStrudel(code);
      addLog(`▶ Fired: ${sectionName}`, "#44cc44");
    } catch (e) {
      addLog(`✗ ${e.message}`, "#cc2200");
      addLog(`Make sure strudel.cc is open and the listener is injected.`, "#885500");
    } finally {
      setIsFiring(false);
    }
  };
  const callDirector = async (prompt) => {
    setIsThinking(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }]
        })
      });
      const data = await res.json();
      const text = data.content?.map(b => b.text||"").join("") || "";
      return JSON.parse(text.replace(/```json|```/g,"").trim());
    } catch(e) {
      addLog("Director error: " + e.message, "#cc0000");
      return null;
    } finally {
      setIsThinking(false);
    }
  };
  const arrangeSong = async () => {
    const summaries = chunks.map(c => ({ id:c.id, name:c.name, energy:c.energy, mood:c.mood, description:c.description }));
    const prompt = `You are a music director for a chopped & screwed / Memphis murder music song.
Available sections: ${JSON.stringify(summaries, null, 2)}
Desired arc: "${arcInput}"
Arrange 6-10 sections. You can repeat. Pick a transition type for each: "hard cut", "filter sweep", "delay bloom", "tempo drag", "silence gap".
Respond ONLY with JSON array:
[{"id":"intro","transition":"silence gap","directorNote":"Let the tape hiss breathe"},...]`;
    const result = await callDirector(prompt);
    if (!result || !Array.isArray(result)) { addLog("Director returned nothing.", "#cc0000"); return; }
    const arranged = result.map(r => {
      const chunk = chunks.find(c => c.id === r.id);
      return chunk ? { ...chunk, transition: r.transition, directorNote: r.directorNote } : null;
    }).filter(Boolean);
    setTimeline(arranged);
    setCurrentIdx(-1);
    setActiveChunk(null);
    setQueuedChunk(null);
    addLog("────────────────────────", "#333");
    addLog(`Director arranged ${arranged.length} sections:`, "#cc8800");
    arranged.forEach((s, i) => addLog(`  ${i+1}. ${s.name} [${s.transition}]`, "#aaa"));
    addLog("────────────────────────", "#333");
    addLog("Hit BEGIN to start performing live.", "#44aa44");
  };
  const advanceSection = async () => {
    const nextIdx = currentIdx + 1;
    if (nextIdx >= timeline.length) {
      addLog("Song complete.", "#cc2200");
      stopStrudel();
      setActiveChunk(null);
      setQueuedChunk(null);
      return;
    }
    const section = timeline[nextIdx];
    setCurrentIdx(nextIdx);
    setActiveChunk(section);
    setQueuedChunk(timeline[nextIdx + 1] || null);
    addLog("────────────────────────", "#333");
    addLog(`▶ Section ${nextIdx+1}/${timeline.length}: ${section.name}`, "#cc2200");
    if (section.transition) addLog(`  Transition: ${section.transition}`, "#885500");
    if (section.directorNote) addLog(`  Director: "${section.directorNote}"`, "#555");
    await fire(section.code, section.name);
    // Async peek-ahead tip
    if (nextIdx + 1 < timeline.length) {
      const next = timeline[nextIdx + 1];
      addLog(`  Up next: ${next.name}`, "#444");
      (async () => {
        const tip = await callDirector(`Current section: "${section.name}" (energy:${section.energy}, mood:${section.mood.join(",")})
Next: "${next.name}" (energy:${next.energy}, mood:${next.mood.join(",")})
Give a 1-sentence performance tip for this transition. JSON only: {"tip":"..."}`);
        if (tip?.tip) addLog(`  💡 ${tip.tip}`, "#336677");
      })();
    } else {
      addLog("  Final section.", "#444");
    }
  };
  return (
    <div style={{ background:"#0a0a0a", minHeight:"100vh", color:"#eee", fontFamily:"monospace", padding:16, fontSize:13 }}>
      {/* Header */}
      <div style={{ borderBottom:"1px solid #1a1a1a", paddingBottom:10, marginBottom:14, display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
        <div>
          <div style={{ fontSize:16, color:"#cc2200", letterSpacing:4 }}>AGENTIC STRUDEL DIRECTOR</div>
          <div style={{ fontSize:9, color:"#333", marginTop:2, letterSpacing:2 }}>CHOPPED & SCREWED x MEMPHIS — AI SONG ORCHESTRATION</div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:6 }}>
          <div style={{ width:7, height:7, borderRadius:"50%", background: strudelStatus==="connected" ? "#44cc44" : strudelStatus==="checking" ? "#cc8800" : "#cc2200" }} />
          <span style={{ fontSize:10, color: strudelStatus==="connected" ? "#44cc44" : "#cc2200" }}>
            {strudelStatus==="connected" ? "STRUDEL LIVE" : strudelStatus==="checking" ? "CHECKING..." : "STRUDEL DISCONNECTED"}
          </span>
        </div>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:14 }}>
        {/* LEFT — Library */}
        <div>
          <div style={{ fontSize:10, color:"#444", marginBottom:8, letterSpacing:2 }}>SECTIONS LIBRARY — click to fire instantly</div>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            {chunks.map(c => {
              const isActive = activeChunk?.id === c.id;
              const isQueued = queuedChunk?.id === c.id;
              return (
                <div key={c.id}
                  onClick={() => fire(c.code, c.name)}
                  style={{ border:`1px solid ${isActive?"#cc2200":isQueued?"#885500":"#222"}`, borderRadius:6, padding:"8px 10px", cursor:"pointer", background:isActive?"#1a0000":isQueued?"#1a0d00":"#0f0f0f", position:"relative" }}>
                  {isActive && <div style={{ position:"absolute", top:5, right:7, fontSize:9, color:"#cc2200" }}>▶ LIVE</div>}
                  {isQueued && <div style={{ position:"absolute", top:5, right:7, fontSize:9, color:"#885500" }}>NEXT</div>}
                  <div style={{ fontSize:12, color:"#eee", marginBottom:3 }}>{c.name}</div>
                  <div style={{ fontSize:10, color:"#555", marginBottom:5 }}>{c.description}</div>
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                    <EnergyBar value={c.energy} />
                    <div style={{ display:"flex", gap:3 }}>
                      {c.mood.slice(0,2).map(m => (
                        <span key={m} style={{ fontSize:8, padding:"1px 4px", borderRadius:2, background:"#1a1a1a", color:"#555" }}>{m}</span>
                      ))}
                    </div>
                    <button onClick={e => { e.stopPropagation(); setEditingChunk(c); setEditCode(c.code); }}
                      style={{ fontSize:9, background:"none", border:"1px solid #222", color:"#444", cursor:"pointer", borderRadius:2, padding:"1px 5px" }}>edit</button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {/* RIGHT */}
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {/* Arc */}
          <div>
            <div style={{ fontSize:10, color:"#444", marginBottom:5, letterSpacing:2 }}>SONG ARC</div>
            <textarea value={arcInput} onChange={e => setArcInput(e.target.value)} rows={3}
              style={{ width:"100%", background:"#0f0f0f", border:"1px solid #222", color:"#eee", padding:8, borderRadius:4, fontFamily:"monospace", fontSize:11, resize:"vertical", boxSizing:"border-box" }} />
            <button onClick={arrangeSong} disabled={isThinking}
              style={{ marginTop:5, width:"100%", padding:"8px 0", background:isThinking?"#1a1a1a":"#cc2200", border:"none", color:isThinking?"#666":"#fff", cursor:isThinking?"not-allowed":"pointer", borderRadius:4, fontFamily:"monospace", fontSize:11, letterSpacing:2 }}>
              {isThinking ? "DIRECTOR THINKING..." : "▶ ARRANGE SONG"}
            </button>
          </div>
          {/* Timeline */}
          {timeline.length > 0 && (
            <div>
              <div style={{ fontSize:10, color:"#444", marginBottom:5, letterSpacing:2 }}>TIMELINE — {timeline.length} sections</div>
              <div style={{ display:"flex", gap:3, overflowX:"auto", paddingBottom:4 }}>
                {timeline.map((s, i) => (
                  <div key={i} onClick={() => { setCurrentIdx(i-1); advanceSection(); }}
                    style={{ minWidth:64, padding:"5px 7px", borderRadius:3, background:i===currentIdx ? "#1a0000" : ENERGY_COLOR(s.energy), border:`1px solid ${i===currentIdx?"#cc2200":"#222"}`, cursor:"pointer", flexShrink:0 }}>
                    <div style={{ fontSize:8, color:"#666" }}>#{i+1}</div>
                    <div style={{ fontSize:9, color:"#ddd", lineHeight:1.3 }}>{s.name.split("—")[0].trim()}</div>
                    <div style={{ marginTop:3 }}><EnergyBar value={s.energy} max={10} /></div>
                    {s.transition && <div style={{ fontSize:7, color:"#444", marginTop:2 }}>{s.transition}</div>}
                  </div>
                ))}
              </div>
              <div style={{ display:"flex", gap:6, marginTop:6 }}>
                <button onClick={advanceSection} disabled={isFiring || (currentIdx >= timeline.length-1 && currentIdx !== -1)}
                  style={{ flex:1, padding:"9px 0", background:currentIdx>=timeline.length-1 && currentIdx!==-1?"#111":"#0d2200", border:`1px solid ${currentIdx>=timeline.length-1 && currentIdx!==-1?"#222":"#1a4400"}`, color:currentIdx>=timeline.length-1 && currentIdx!==-1?"#333":"#66ff22", cursor:"pointer", borderRadius:4, fontFamily:"monospace", fontSize:11, letterSpacing:2 }}>
                  {isFiring ? "FIRING..." : currentIdx===-1 ? "▶ BEGIN" : currentIdx>=timeline.length-1 ? "SONG END" : "▶ NEXT SECTION"}
                </button>
                <button onClick={() => { setCurrentIdx(-1); setActiveChunk(null); setQueuedChunk(null); stopStrudel(); addLog("Stopped + reset.", "#666"); }}
                  style={{ padding:"9px 12px", background:"#0f0f0f", border:"1px solid #222", color:"#555", cursor:"pointer", borderRadius:4, fontFamily:"monospace" }}>■ STOP</button>
              </div>
            </div>
          )}
          {/* Log */}
          <div>
            <div style={{ fontSize:10, color:"#444", marginBottom:5, letterSpacing:2 }}>DIRECTOR LOG</div>
            <div style={{ background:"#0a0a0a", border:"1px solid #1a1a1a", borderRadius:4, padding:8, height:180, overflowY:"auto", fontSize:11 }}>
              {log.length===0 && <div style={{ color:"#333" }}>Waiting...</div>}
              {log.map(e => <div key={e.id} style={{ color:e.color, lineHeight:1.7 }}>{e.msg}</div>)}
              <div ref={logEndRef} />
            </div>
          </div>
          {/* Status hint */}
          {strudelStatus === "disconnected" && (
            <div style={{ background:"#1a0000", border:"1px solid #440000", borderRadius:4, padding:10, fontSize:11, color:"#cc4444" }}>
              ⚠ Relay not detected. Run: node strudel-relay.js — then paste the listener script into the Strudel console (F12).
            </div>
          )}
        </div>
      </div>
      {/* Edit modal */}
      {editingChunk && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.9)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:100 }}>
          <div style={{ background:"#0f0f0f", border:"1px solid #333", borderRadius:8, padding:20, width:580, maxWidth:"90vw" }}>
            <div style={{ fontSize:12, color:"#cc2200", marginBottom:10, letterSpacing:2 }}>EDIT: {editingChunk.name}</div>
            <textarea value={editCode} onChange={e => setEditCode(e.target.value)} rows={14}
              style={{ width:"100%", background:"#0a0a0a", border:"1px solid #222", color:"#eee", padding:10, borderRadius:4, fontFamily:"monospace", fontSize:10, resize:"vertical", boxSizing:"border-box" }} />
            <div style={{ display:"flex", gap:8, marginTop:10 }}>
              <button onClick={() => { setChunks(p => p.map(c => c.id===editingChunk.id ? {...c,code:editCode} : c)); setEditingChunk(null); addLog(`Saved: ${editingChunk.name}`, "#44aa44"); }}
                style={{ flex:1, padding:"8px 0", background:"#0d2200", border:"1px solid #1a4400", color:"#66ff22", cursor:"pointer", borderRadius:4, fontFamily:"monospace", fontSize:11 }}>SAVE</button>
              <button onClick={() => { fire(editCode, editingChunk.name + " (preview)"); }}
                style={{ flex:1, padding:"8px 0", background:"#1a0000", border:"1px solid #440000", color:"#cc4444", cursor:"pointer", borderRadius:4, fontFamily:"monospace", fontSize:11 }}>▶ TEST LIVE</button>
              <button onClick={() => setEditingChunk(null)}
                style={{ flex:1, padding:"8px 0", background:"#0f0f0f", border:"1px solid #222", color:"#555", cursor:"pointer", borderRadius:4, fontFamily:"monospace", fontSize:11 }}>CANCEL</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
