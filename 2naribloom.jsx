import React, { useState, useEffect, useMemo } from "react";
import { useState, useEffect, useMemo } from "react";

// ─────────────────────────────────────────────
// SEED DATA — 6 months of realistic cycle data
// ─────────────────────────────────────────────
const CYCLE_LENGTH = 28;
const PHASES = ["menstrual","follicular","ovulatory","luteal"];
function getPhase(dayInCycle) {
  if (dayInCycle <= 5) return "menstrual";
  if (dayInCycle <= 13) return "follicular";
  if (dayInCycle <= 16) return "ovulatory";
  return "luteal";
}
function seed(cycleNum, dayInCycle) {
  const phase = getPhase(dayInCycle);
  const n = (cycleNum * 37 + dayInCycle * 13) % 100;
  const rng = (min, max) => min + ((n * (max - min + 1)) % (max - min + 1));
  const ironUsed = phase === "luteal" && dayInCycle > 19 ? (n % 3 !== 0) : (n % 4 === 0);
  const baseFatigue = phase === "luteal" ? 3 : phase === "menstrual" ? 2 : 1;
  const ironBonus = ironUsed ? 1 : 0;
  const energy = Math.max(1, Math.min(5, 4 - baseFatigue + ironBonus + (n % 2)));
  const mood = phase === "luteal" ? rng(1,3) : phase === "follicular" ? rng(3,5) : rng(2,4);
  const flow = phase === "menstrual" ? (dayInCycle <= 2 ? 3 : dayInCycle <= 4 ? 2 : 1) : 0;
  const symptomsPool = {
    menstrual: ["cramps","fatigue","lower back pain","headache"],
    follicular: ["clear skin","high energy","motivated"],
    ovulatory: ["mild cramps","increased libido","cervical mucus"],
    luteal: ["bloating","mood swings","breast tenderness","fatigue","irritability"]
  };
  const symptomList = symptomsPool[phase];
  const symptoms = symptomList.filter((_, i) => (n + i) % 3 === 0);
  return { phase, energy, mood, flow, symptoms, ironUsed };
}
function buildSeededData() {
  const today = new Date(2025, 0, 1); // Jan 1 2025 as anchor
  const logs = [];
  for (let c = 0; c < 6; c++) {
    for (let d = 1; d <= CYCLE_LENGTH; d++) {
      const date = new Date(today);
      date.setDate(today.getDate() + c * CYCLE_LENGTH + d - 1);
      const s = seed(c, d);
      logs.push({ cycle: c + 1, dayInCycle: d, date: date.toISOString().split("T")[0], ...s });
    }
  }
  return logs;
}
const SEEDED_LOGS = buildSeededData();

// ─────────────────────────────────────────────
// INTELLIGENCE ENGINE
// ─────────────────────────────────────────────
function computeBaseline(logs) {
  // Use cycles 1-3 as baseline
  const baseline = {};
  ["energy","mood","flow"].forEach(metric => {
    ["menstrual","follicular","ovulatory","luteal"].forEach(phase => {
      const vals = logs.filter(l => l.cycle <= 3 && l.phase === phase).map(l => l[metric]);
      if (!vals.length) return;
      const mean = vals.reduce((a,b) => a+b,0) / vals.length;
      const variance = vals.reduce((a,b) => a + (b-mean)**2, 0) / vals.length;
      baseline[`${metric}_${phase}`] = { mean, std: Math.sqrt(variance) };
    });
  });
  return baseline;
}

function detectDrift(logs, baseline, cycleNum) {
  if (cycleNum < 4) return [];
  const alerts = [];
  const recent = logs.filter(l => l.cycle === cycleNum);
  ["energy","mood"].forEach(metric => {
    ["luteal","menstrual"].forEach(phase => {
      const key = `${metric}_${phase}`;
      if (!baseline[key]) return;
      const vals = recent.filter(l => l.phase === phase).map(l => l[metric]);
      if (!vals.length) return;
      const mean = vals.reduce((a,b)=>a+b,0)/vals.length;
      const { mean: bMean, std: bStd } = baseline[key];
      const deviation = (mean - bMean) / (bStd || 0.5);
      if (Math.abs(deviation) > 1.5) {
        alerts.push({
          metric, phase,
          direction: deviation < 0 ? "below" : "above",
          deviation: Math.abs(deviation).toFixed(1),
          current: mean.toFixed(1),
          baseline: bMean.toFixed(1)
        });
      }
    });
  });
  return alerts;
}

function computeCorrelations(logs) {
  // Iron usage vs energy in luteal phase across all logged cycles
  const lutealLogs = logs.filter(l => l.phase === "luteal" && l.cycle <= 6);
  const ironOn = lutealLogs.filter(l => l.ironUsed).map(l => l.energy);
  const ironOff = lutealLogs.filter(l => !l.ironUsed).map(l => l.energy);
  const avg = arr => arr.length ? arr.reduce((a,b)=>a+b,0)/arr.length : 0;
  const ironEffect = avg(ironOn) - avg(ironOff);

  // Mood across phases
  const phaseMood = {};
  PHASES.forEach(p => {
    const vals = logs.filter(l => l.phase === p).map(l => l.mood);
    phaseMood[p] = avg(vals).toFixed(1);
  });

  return { ironEffect: ironEffect.toFixed(2), ironOn: avg(ironOn).toFixed(1), ironOff: avg(ironOff).toFixed(1), phaseMood };
}

function generateHealthBrief(logs, baseline, corr, cycleNum) {
  if (cycleNum < 4) return null;
  const drifts = detectDrift(logs, baseline, cycleNum);
  const avgLutealEnergy = (logs.filter(l=>l.cycle===cycleNum&&l.phase==="luteal").reduce((a,b)=>a+b.energy,0) / Math.max(1, logs.filter(l=>l.cycle===cycleNum&&l.phase==="luteal").length)).toFixed(1);
  const ironUsageDays = logs.filter(l=>l.cycle===cycleNum&&l.ironUsed).length;
  return {
    cycle: cycleNum,
    avgLutealEnergy,
    ironUsageDays,
    ironEffect: corr.ironEffect,
    drifts,
    topInsight: parseFloat(corr.ironEffect) > 0
      ? `Iron supplement usage correlates with +${corr.ironEffect} energy points in your luteal phase`
      : `Iron supplement usage pattern shows no significant energy difference this cycle`,
    recommendation: parseFloat(corr.ironEffect) > 0
      ? "Continue iron supplementation through luteal phase days 15–28 to sustain energy baseline"
      : "Consider adjusting iron supplementation timing — your current pattern shows minimal benefit"
  };
}

// ─────────────────────────────────────────────
// DESIGN TOKENS — earthy, clinical luxury
// ─────────────────────────────────────────────
const T = {
  bloom: "#C2534A",
  bloomLight: "#F5EAE8",
  bloomMid: "#E8A09A",
  sage: "#5C7A6A",
  sageLight: "#EAF0EB",
  clay: "#8C6B57",
  clayLight: "#F5EDE6",
  ink: "#1C1917",
  inkMid: "#4A4540",
  inkLight: "#8B8680",
  parchment: "#FAF8F4",
  parchmentMid: "#F0EDE6",
  border: "rgba(28,25,23,0.12)",
  borderMid: "rgba(28,25,23,0.08)",
};

const PHASE_COLORS = {
  menstrual: { bg: "#FDE8E6", text: "#8C2E25", dot: "#C2534A" },
  follicular: { bg: "#E8F0EB", text: "#2E5E3A", dot: "#5C7A6A" },
  ovulatory: { bg: "#EDE8F5", text: "#4A3080", dot: "#7A5FC2" },
  luteal: { bg: "#FDF3E3", text: "#7A4D20", dot: "#C2844A" },
};

// ─────────────────────────────────────────────
// UI COMPONENTS
// ─────────────────────────────────────────────
const PhaseChip = ({ phase }) => {
  const c = PHASE_COLORS[phase] || {};
  return (
    <span style={{
      display:"inline-flex",alignItems:"center",gap:5,
      background:c.bg,color:c.text,
      padding:"3px 10px",borderRadius:20,
      fontSize:11,fontWeight:600,letterSpacing:"0.04em",textTransform:"uppercase"
    }}>
      <span style={{width:6,height:6,borderRadius:"50%",background:c.dot,flexShrink:0}}/>
      {phase}
    </span>
  );
};

const MetricDot = ({ value, max=5, color="#C2534A" }) => (
  <div style={{display:"flex",gap:3}}>
    {Array.from({length:max},(_,i)=>(
      <div key={i} style={{
        width:7,height:7,borderRadius:"50%",
        background: i < value ? color : T.borderMid,
        border:`1px solid ${i < value ? color : T.border}`
      }}/>
    ))}
  </div>
);

const Card = ({ children, style={} }) => (
  <div style={{
    background:"white",borderRadius:16,border:`0.5px solid ${T.border}`,
    padding:"20px 24px",...style
  }}>
    {children}
  </div>
);

const InsightCard = ({ icon, title, value, sub, accent="#C2534A" }) => (
  <div style={{
    background:T.parchment,borderRadius:12,padding:"14px 18px",
    border:`0.5px solid ${T.border}`,display:"flex",flexDirection:"column",gap:6
  }}>
    <div style={{fontSize:18}}>{icon}</div>
    <div style={{fontSize:12,color:T.inkLight,fontWeight:500,letterSpacing:"0.04em",textTransform:"uppercase"}}>{title}</div>
    <div style={{fontSize:24,fontWeight:700,color:accent,fontFamily:"'Georgia', serif"}}>{value}</div>
    {sub && <div style={{fontSize:12,color:T.inkMid}}>{sub}</div>}
  </div>
);

// ─────────────────────────────────────────────
// SCREENS
// ─────────────────────────────────────────────

function Onboarding({ onComplete }) {
  const [step, setStep] = useState(0);
  const steps = [
    {
      title: "Your body has a story.",
      sub: "NariBloom listens and learns it.",
      body: "Unlike any box subscription, NariBloom builds a longitudinal record of your health. The longer you use it, the more precisely it serves you.",
      cta: "Begin"
    },
    {
      title: "The first 3 cycles are sacred.",
      sub: "We observe. We don't assert.",
      body: "For your first three cycles, we collect without judgment. No recommendations, no guesses. Only your patterns, building your personal baseline.",
      cta: "Understood"
    },
    {
      title: "Then, your data speaks.",
      sub: "Month 4 onwards: intelligence activates.",
      body: "Correlations surface. Drift alerts notify you. Your monthly health brief, the moment we show you what we've learned, arrives at every renewal.",
      cta: "Start my journey"
    }
  ];
  const s = steps[step];
  return (
    <div style={{
      minHeight:"100vh",background:T.parchment,display:"flex",flexDirection:"column",
      alignItems:"center",justifyContent:"center",padding:"40px 24px",fontFamily:"'Georgia',serif"
    }}>
      <div style={{marginBottom:40,display:"flex",gap:8}}>
        {steps.map((_,i)=>(
          <div key={i} style={{
            width: i===step ? 28 : 8,height:8,borderRadius:4,
            background: i<=step ? T.bloom : T.border,transition:"all 0.3s"
          }}/>
        ))}
      </div>
      <div style={{maxWidth:420,textAlign:"center"}}>
        <div style={{
          width:64,height:64,borderRadius:"50%",background:T.bloomLight,
          border:`2px solid ${T.bloomMid}`,margin:"0 auto 32px",
          display:"flex",alignItems:"center",justifyContent:"center",fontSize:28
        }}>🌸</div>
        <h1 style={{fontSize:28,fontWeight:700,color:T.ink,margin:"0 0 8px",lineHeight:1.2}}>{s.title}</h1>
        <p style={{fontSize:16,color:T.bloom,fontWeight:500,margin:"0 0 20px",fontStyle:"italic"}}>{s.sub}</p>
        <p style={{fontSize:15,color:T.inkMid,lineHeight:1.7,margin:"0 0 40px",fontFamily:"system-ui,sans-serif"}}>{s.body}</p>
        <button
          onClick={()=>step<steps.length-1?setStep(step+1):onComplete()}
          style={{
            background:T.bloom,color:"white",border:"none",
            borderRadius:12,padding:"14px 40px",fontSize:16,fontWeight:600,
            cursor:"pointer",letterSpacing:"0.02em",fontFamily:"system-ui,sans-serif"
          }}
        >{s.cta}</button>
      </div>
    </div>
  );
}

function Dashboard({ logs, baseline, currentCycle, setScreen, activeDay }) {
  const isInsightPhase = currentCycle >= 4;
  const corr = useMemo(()=>computeCorrelations(logs),[logs]);
  const drifts = useMemo(()=>detectDrift(logs,baseline,currentCycle),[logs,baseline,currentCycle]);
  const todayLog = logs.find(l=>l.cycle===currentCycle&&l.dayInCycle===activeDay);
  const cycleProgress = Math.round((activeDay/CYCLE_LENGTH)*100);

  return (
    <div style={{padding:"0 0 40px"}}>
      {/* Header */}
      <div style={{
        background:`linear-gradient(160deg, ${T.bloomLight} 0%, ${T.parchment} 100%)`,
        padding:"28px 24px 24px",borderBottom:`0.5px solid ${T.border}`
      }}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div>
            <div style={{fontSize:11,color:T.inkLight,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:4}}>
              Cycle {currentCycle} · Day {activeDay}
            </div>
            <h2 style={{fontSize:22,fontWeight:700,color:T.ink,margin:0,fontFamily:"'Georgia',serif"}}>
              {todayLog ? `Good morning` : "Your Dashboard"}
            </h2>
            {todayLog && <div style={{marginTop:8}}><PhaseChip phase={todayLog.phase}/></div>}
          </div>
          <div style={{
            background:"white",borderRadius:50,padding:"6px 14px",
            fontSize:12,fontWeight:600,color:T.bloom,border:`1px solid ${T.bloomMid}`
          }}>
            Month {currentCycle}
          </div>
        </div>

        {/* Cycle progress bar */}
        <div style={{marginTop:20}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:6}}>
            <span style={{fontSize:11,color:T.inkLight,fontWeight:500}}>Cycle progress</span>
            <span style={{fontSize:11,color:T.inkMid,fontWeight:600}}>Day {activeDay} / {CYCLE_LENGTH}</span>
          </div>
          <div style={{height:4,background:T.border,borderRadius:2}}>
            <div style={{
              width:`${cycleProgress}%`,height:"100%",borderRadius:2,
              background:`linear-gradient(90deg, ${T.bloom}, ${T.bloomMid})`
            }}/>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",marginTop:4}}>
            {PHASES.map(p=>(
              <div key={p} style={{
                width:6,height:6,borderRadius:"50%",
                background:PHASE_COLORS[p].dot,
                opacity: todayLog?.phase===p?1:0.35
              }}/>
            ))}
          </div>
        </div>
      </div>

      <div style={{padding:"20px 16px",display:"flex",flexDirection:"column",gap:16}}>
        {/* Intelligence phase status */}
        {!isInsightPhase ? (
          <Card style={{background:`linear-gradient(135deg,${T.sageLight},white)`,border:`1px solid ${T.sage}30`}}>
            <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
              <div style={{fontSize:24,flexShrink:0}}>👁</div>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:T.sage,marginBottom:4}}>Observation Mode</div>
                <div style={{fontSize:13,color:T.inkMid,lineHeight:1.6}}>
                  Building your baseline across {3-currentCycle+1} more {3-currentCycle+1===1?"cycle":"cycles"}.
                  Insights activate at Month 4 — when we have enough data to see <em>your</em> patterns.
                </div>
                <div style={{marginTop:10,display:"flex",gap:4}}>
                  {[1,2,3].map(i=>(
                    <div key={i} style={{
                      height:4,flex:1,borderRadius:2,
                      background: i<=currentCycle ? T.sage : T.border
                    }}/>
                  ))}
                </div>
                <div style={{fontSize:11,color:T.inkLight,marginTop:4}}>{currentCycle}/3 cycles complete</div>
              </div>
            </div>
          </Card>
        ) : (
          <Card style={{background:`linear-gradient(135deg,${T.bloomLight},white)`,border:`1px solid ${T.bloomMid}40`}}>
            <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
              <div style={{fontSize:24,flexShrink:0}}>✦</div>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:T.bloom,marginBottom:4}}>Intelligence Active</div>
                <div style={{fontSize:13,color:T.inkMid,lineHeight:1.6}}>
                  Your baseline is set. Patterns are surfacing. Every log refines your personal model.
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* Drift alerts */}
        {isInsightPhase && drifts.length > 0 && (
          <Card style={{border:`1px solid #E8A09A50`}}>
            <div style={{fontSize:13,fontWeight:700,color:T.clay,marginBottom:12,display:"flex",alignItems:"center",gap:6}}>
              <span style={{fontSize:16}}>⚡</span> Drift Detected
            </div>
            {drifts.map((d,i)=>(
              <div key={i} style={{
                background:T.clayLight,borderRadius:8,padding:"10px 14px",marginBottom:8,
                fontSize:12,color:T.inkMid,lineHeight:1.6
              }}>
                Your <strong>{d.metric}</strong> in <strong>{d.phase}</strong> phase is {d.deviation}σ {d.direction} your baseline
                <br/>
                <span style={{color:T.inkLight}}>Current: {d.current} · Baseline avg: {d.baseline}</span>
              </div>
            ))}
          </Card>
        )}

        {/* Quick metrics */}
        {todayLog && (
          <div>
            <div style={{fontSize:12,color:T.inkLight,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:10}}>Today</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              <div style={{background:T.parchment,borderRadius:12,padding:"14px 16px",border:`0.5px solid ${T.border}`}}>
                <div style={{fontSize:11,color:T.inkLight,fontWeight:600,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Energy</div>
                <MetricDot value={todayLog.energy} color={T.bloom}/>
                <div style={{fontSize:20,fontWeight:700,color:T.ink,marginTop:6,fontFamily:"'Georgia',serif"}}>{todayLog.energy}<span style={{fontSize:13,fontWeight:400,color:T.inkLight}}>/5</span></div>
              </div>
              <div style={{background:T.parchment,borderRadius:12,padding:"14px 16px",border:`0.5px solid ${T.border}`}}>
                <div style={{fontSize:11,color:T.inkLight,fontWeight:600,marginBottom:8,textTransform:"uppercase",letterSpacing:"0.04em"}}>Mood</div>
                <MetricDot value={todayLog.mood} color={T.sage}/>
                <div style={{fontSize:20,fontWeight:700,color:T.ink,marginTop:6,fontFamily:"'Georgia',serif"}}>{todayLog.mood}<span style={{fontSize:13,fontWeight:400,color:T.inkLight}}>/5</span></div>
              </div>
            </div>
          </div>
        )}

        {/* Correlations (insight phase only) */}
        {isInsightPhase && (
          <div>
            <div style={{fontSize:12,color:T.inkLight,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:10}}>Your Patterns</div>
            <Card>
              <div style={{fontSize:13,fontWeight:700,color:T.ink,marginBottom:14,display:"flex",alignItems:"center",gap:6}}>
                <span>Iron × Energy (Luteal)</span>
              </div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:16}}>
                <div style={{textAlign:"center"}}>
                  <div style={{fontSize:11,color:T.inkLight,marginBottom:4}}>With iron</div>
                  <div style={{fontSize:22,fontWeight:700,color:T.sage,fontFamily:"'Georgia',serif"}}>{corr.ironOn}</div>
                </div>
                <div style={{flex:1,height:2,background:T.border,margin:"0 12px",position:"relative"}}>
                  <div style={{
                    position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",
                    background:T.bloomLight,border:`1px solid ${T.bloomMid}`,
                    borderRadius:8,padding:"2px 8px",fontSize:11,fontWeight:600,color:T.bloom,
                    whiteSpace:"nowrap"
                  }}>+{corr.ironEffect} pts</div>
                </div>
                <div style={{textAlign:"center"}}>
                  <div style={{fontSize:11,color:T.inkLight,marginBottom:4}}>Without iron</div>
                  <div style={{fontSize:22,fontWeight:700,color:T.clay,fontFamily:"'Georgia',serif"}}>{corr.ironOff}</div>
                </div>
              </div>
              <div style={{
                background:T.sageLight,borderRadius:8,padding:"8px 12px",
                fontSize:12,color:T.sage,lineHeight:1.5,fontStyle:"italic"
              }}>
                Iron supplementation correlates with noticeably higher energy in your luteal phase.
              </div>
            </Card>
          </div>
        )}

        {/* CTA Row */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:4}}>
          <button onClick={()=>setScreen("log")} style={{
            background:T.bloom,color:"white",border:"none",borderRadius:12,
            padding:"14px",fontSize:13,fontWeight:600,cursor:"pointer"
          }}>+ Log Today</button>
          <button onClick={()=>setScreen("insights")} style={{
            background:"white",color:T.ink,border:`1px solid ${T.border}`,borderRadius:12,
            padding:"14px",fontSize:13,fontWeight:600,cursor:"pointer"
          }}>{isInsightPhase?"View Insights":"View Progress"}</button>
        </div>
      </div>
    </div>
  );
}

function LoggingScreen({ logs, currentCycle, activeDay, onLog }) {
  const existing = logs.find(l=>l.cycle===currentCycle&&l.dayInCycle===activeDay);
  const [energy, setEnergy] = useState(existing?.energy||3);
  const [mood, setMood] = useState(existing?.mood||3);
  const [symptoms, setSymptoms] = useState(existing?.symptoms||[]);
  const [ironUsed, setIronUsed] = useState(existing?.ironUsed||false);
  const [saved, setSaved] = useState(false);
  const phase = getPhase(activeDay);
  const symptomOptions = ["fatigue","cramps","bloating","headache","breast tenderness","mood swings","clear energy","motivated"];

  function handleSave() {
    onLog({ energy, mood, symptoms, ironUsed });
    setSaved(true);
    setTimeout(()=>setSaved(false),2000);
  }

  return (
    <div style={{padding:"24px 16px",display:"flex",flexDirection:"column",gap:20}}>
      <div>
        <div style={{fontSize:11,color:T.inkLight,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:4}}>Today · Cycle {currentCycle} Day {activeDay}</div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <h2 style={{fontSize:22,fontWeight:700,color:T.ink,margin:0,fontFamily:"'Georgia',serif"}}>Daily Log</h2>
          <PhaseChip phase={phase}/>
        </div>
      </div>

      <Card>
        <div style={{fontSize:13,fontWeight:600,color:T.inkMid,marginBottom:16}}>Energy Level</div>
        <div style={{display:"flex",justifyContent:"space-between",gap:8}}>
          {[1,2,3,4,5].map(v=>(
            <button key={v} onClick={()=>setEnergy(v)} style={{
              flex:1,height:44,borderRadius:10,border:`1.5px solid ${energy===v?T.bloom:T.border}`,
              background: energy===v?T.bloom:"white",
              color: energy===v?"white":T.inkMid,
              fontWeight:700,fontSize:16,cursor:"pointer",transition:"all 0.15s"
            }}>{v}</button>
          ))}
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:6,fontSize:11,color:T.inkLight}}>
          <span>Exhausted</span><span>Vibrant</span>
        </div>
      </Card>

      <Card>
        <div style={{fontSize:13,fontWeight:600,color:T.inkMid,marginBottom:16}}>Mood</div>
        <div style={{display:"flex",justifyContent:"space-between",gap:8}}>
          {[[1,"😔"],[2,"😕"],[3,"😐"],[4,"🙂"],[5,"😊"]].map(([v,e])=>(
            <button key={v} onClick={()=>setMood(v)} style={{
              flex:1,height:44,borderRadius:10,border:`1.5px solid ${mood===v?T.sage:T.border}`,
              background: mood===v?T.sage:"white",
              fontSize:20,cursor:"pointer",transition:"all 0.15s"
            }}>{e}</button>
          ))}
        </div>
      </Card>

      <Card>
        <div style={{fontSize:13,fontWeight:600,color:T.inkMid,marginBottom:12}}>Symptoms</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
          {symptomOptions.map(s=>(
            <button key={s} onClick={()=>setSymptoms(p=>p.includes(s)?p.filter(x=>x!==s):[...p,s])} style={{
              padding:"7px 14px",borderRadius:20,fontSize:12,fontWeight:500,cursor:"pointer",
              border:`1px solid ${symptoms.includes(s)?T.bloom:T.border}`,
              background: symptoms.includes(s)?T.bloomLight:"white",
              color: symptoms.includes(s)?T.bloom:T.inkMid,transition:"all 0.15s"
            }}>{s}</button>
          ))}
        </div>
      </Card>

      <Card>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:T.inkMid}}>Iron Supplement</div>
            <div style={{fontSize:11,color:T.inkLight,marginTop:2}}>Taken today?</div>
          </div>
          <button onClick={()=>setIronUsed(p=>!p)} style={{
            width:52,height:28,borderRadius:14,border:"none",cursor:"pointer",
            background: ironUsed?T.sage:T.border,
            position:"relative",transition:"background 0.2s"
          }}>
            <div style={{
              width:22,height:22,borderRadius:"50%",background:"white",
              position:"absolute",top:3,transition:"left 0.2s",
              left: ironUsed?26:3
            }}/>
          </button>
        </div>
      </Card>

      <button onClick={handleSave} style={{
        background: saved?T.sage:T.bloom,color:"white",border:"none",borderRadius:12,
        padding:"16px",fontSize:15,fontWeight:700,cursor:"pointer",transition:"background 0.3s"
      }}>{saved?"✓ Saved!":"Save Today's Log"}</button>
    </div>
  );
}

function InsightsScreen({ logs, baseline, currentCycle }) {
  const isInsightPhase = currentCycle >= 4;
  const corr = useMemo(()=>computeCorrelations(logs),[logs]);
  const brief = useMemo(()=>generateHealthBrief(logs,baseline,corr,currentCycle),[logs,baseline,corr,currentCycle]);
  const drifts = useMemo(()=>detectDrift(logs,baseline,currentCycle),[logs,baseline,currentCycle]);

  // Build phase energy chart data
  const phaseData = PHASES.map(p=>{
    const vals = logs.filter(l=>l.phase===p&&l.cycle>=1).map(l=>l.energy);
    const avg = vals.length ? vals.reduce((a,b)=>a+b,0)/vals.length : 0;
    return { phase:p, avg };
  });
  const maxAvg = Math.max(...phaseData.map(d=>d.avg));

  if (!isInsightPhase) {
    return (
      <div style={{padding:"24px 16px"}}>
        <h2 style={{fontSize:22,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif",marginBottom:8}}>Your Progress</h2>
        <p style={{fontSize:14,color:T.inkMid,lineHeight:1.7,marginBottom:24}}>
          You're in the observation phase. Insights unlock after 3 complete cycles.
        </p>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
          {[1,2,3].map(i=>(
            <div key={i} style={{
              background: i<=currentCycle?T.bloomLight:T.parchment,
              borderRadius:12,padding:"16px",
              border:`1px solid ${i<=currentCycle?T.bloomMid:T.border}`,
              textAlign:"center"
            }}>
              <div style={{fontSize:20,marginBottom:6}}>{i<=currentCycle?"✓":"○"}</div>
              <div style={{fontSize:12,fontWeight:600,color:i<=currentCycle?T.bloom:T.inkLight}}>Cycle {i}</div>
            </div>
          ))}
        </div>
        <div style={{
          background:T.sageLight,borderRadius:12,padding:"16px",marginTop:20,
          fontSize:13,color:T.sage,lineHeight:1.6,border:`1px solid ${T.sage}30`
        }}>
          Keep logging daily. Your baseline is being constructed silently — the more consistent your logs, the more precise your insights will be.
        </div>
      </div>
    );
  }

  return (
    <div style={{padding:"24px 16px",display:"flex",flexDirection:"column",gap:20}}>
      <div>
        <h2 style={{fontSize:22,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif",margin:"0 0 4px"}}>Your Intelligence</h2>
        <p style={{fontSize:13,color:T.inkLight,margin:0}}>Computed across {currentCycle} cycles of data</p>
      </div>

      {/* Phase energy profile */}
      <Card>
        <div style={{fontSize:13,fontWeight:700,color:T.ink,marginBottom:16}}>Energy by Phase</div>
        {phaseData.map(({phase,avg})=>(
          <div key={phase} style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
              <PhaseChip phase={phase}/>
              <span style={{fontSize:13,fontWeight:600,color:T.ink}}>{avg.toFixed(1)}</span>
            </div>
            <div style={{height:6,background:T.parchmentMid,borderRadius:3}}>
              <div style={{
                width:`${(avg/5)*100}%`,height:"100%",borderRadius:3,
                background:PHASE_COLORS[phase].dot,transition:"width 0.6s"
              }}/>
            </div>
          </div>
        ))}
      </Card>

      {/* Baseline vs current */}
      <Card>
        <div style={{fontSize:13,fontWeight:700,color:T.ink,marginBottom:4}}>Baseline Comparison</div>
        <div style={{fontSize:12,color:T.inkLight,marginBottom:16}}>Your personal norms (cycles 1–3) vs. cycle {currentCycle}</div>
        {["energy","mood"].map(metric=>{
          const phases = ["luteal","menstrual"];
          return phases.map(phase=>{
            const key = `${metric}_${phase}`;
            if (!baseline[key]) return null;
            const { mean } = baseline[key];
            const currentVals = logs.filter(l=>l.cycle===currentCycle&&l.phase===phase).map(l=>l[metric]);
            const currentMean = currentVals.length ? currentVals.reduce((a,b)=>a+b,0)/currentVals.length : mean;
            const diff = currentMean - mean;
            return (
              <div key={key} style={{
                display:"flex",justifyContent:"space-between",alignItems:"center",
                padding:"10px 0",borderBottom:`0.5px solid ${T.border}`
              }}>
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:T.inkMid,textTransform:"capitalize"}}>{metric} · {phase}</div>
                  <div style={{fontSize:11,color:T.inkLight}}>Baseline: {mean.toFixed(1)}</div>
                </div>
                <div style={{
                  padding:"4px 12px",borderRadius:20,fontSize:12,fontWeight:700,
                  background: Math.abs(diff)<0.3?T.parchment:diff>0?T.sageLight:T.bloomLight,
                  color: Math.abs(diff)<0.3?T.inkMid:diff>0?T.sage:T.bloom
                }}>
                  {diff>0.1?`+${diff.toFixed(1)}`:diff<-0.1?diff.toFixed(1):"On track"}
                </div>
              </div>
            );
          });
        })}
      </Card>

      {/* Top correlation */}
      <Card style={{border:`1px solid ${T.bloomMid}50`}}>
        <div style={{fontSize:11,color:T.bloom,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>Key Correlation</div>
        <div style={{fontSize:15,fontWeight:600,color:T.ink,lineHeight:1.5,marginBottom:12}}>
          {brief?.topInsight}
        </div>
        <div style={{
          background:T.bloomLight,borderRadius:8,padding:"10px 14px",
          fontSize:12,color:T.inkMid,lineHeight:1.6,fontStyle:"italic"
        }}>
          Recommendation: {brief?.recommendation}
        </div>
      </Card>

      {/* Drift alerts */}
      {drifts.length > 0 && (
        <Card>
          <div style={{fontSize:13,fontWeight:700,color:T.clay,marginBottom:12}}>⚡ Active Drift Alerts</div>
          {drifts.map((d,i)=>(
            <div key={i} style={{
              background:T.clayLight,borderRadius:8,padding:"12px 14px",marginBottom:8,
              fontSize:13,color:T.inkMid,lineHeight:1.6
            }}>
              <strong style={{color:T.clay}}>{d.metric}</strong> in {d.phase} is {d.deviation}σ {d.direction} your personal baseline.
              <br/>
              <span style={{fontSize:11,color:T.inkLight}}>Current avg: {d.current} · Your norm: {d.baseline}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function HealthBriefScreen({ logs, baseline, currentCycle }) {
  const corr = useMemo(()=>computeCorrelations(logs),[logs]);
  const brief = useMemo(()=>generateHealthBrief(logs,baseline,corr,currentCycle),[logs,baseline,corr,currentCycle]);
  const isInsightPhase = currentCycle >= 4;

  if (!isInsightPhase) {
    return (
      <div style={{padding:"24px 16px",textAlign:"center"}}>
        <div style={{fontSize:48,marginBottom:16}}>📋</div>
        <h2 style={{fontSize:20,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif",marginBottom:8}}>Health Brief</h2>
        <p style={{fontSize:14,color:T.inkMid,lineHeight:1.7}}>
          Your first Health Brief generates after Cycle 3. It will show your patterns, correlations, and what the platform has learned about you.
        </p>
      </div>
    );
  }

  return (
    <div style={{padding:"24px 16px",display:"flex",flexDirection:"column",gap:20}}>
      <div style={{
        background:`linear-gradient(160deg,${T.bloomLight},${T.parchment})`,
        borderRadius:16,padding:"24px",border:`0.5px solid ${T.bloomMid}40`
      }}>
        <div style={{fontSize:11,color:T.bloom,fontWeight:600,letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:6}}>
          Monthly Health Brief · Cycle {currentCycle}
        </div>
        <h2 style={{fontSize:22,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif",margin:"0 0 4px"}}>
          What we've learned
        </h2>
        <p style={{fontSize:13,color:T.inkMid,margin:0}}>Based on {logs.length} data points across {currentCycle} cycles</p>
      </div>

      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
        <InsightCard icon="⚡" title="Luteal energy" value={brief?.avgLutealEnergy} sub="your avg / 5" accent={T.bloom}/>
        <InsightCard icon="💊" title="Iron days" value={brief?.ironUsageDays} sub={`cycle ${currentCycle}`} accent={T.sage}/>
        <InsightCard icon="📈" title="Iron effect" value={`+${brief?.ironEffect}`} sub="energy points" accent={T.clay}/>
        <InsightCard icon="🔔" title="Drift alerts" value={detectDrift(logs,baseline,currentCycle).length} sub="active" accent={T.clay}/>
      </div>

      <Card>
        <div style={{fontSize:12,color:T.bloom,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:8}}>Key Finding</div>
        <p style={{fontSize:14,color:T.ink,lineHeight:1.7,margin:"0 0 12px"}}>{brief?.topInsight}</p>
        <div style={{borderTop:`0.5px solid ${T.border}`,paddingTop:12}}>
          <div style={{fontSize:12,color:T.inkLight,marginBottom:6,fontWeight:600}}>Forward Recommendation</div>
          <p style={{fontSize:13,color:T.inkMid,lineHeight:1.6,margin:0,fontStyle:"italic"}}>{brief?.recommendation}</p>
        </div>
      </Card>

      <Card>
        <div style={{fontSize:12,color:T.sage,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:12}}>Phase Mood Profile</div>
        {PHASES.map(p=>(
          <div key={p} style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
            <PhaseChip phase={p}/>
            <div style={{display:"flex",alignItems:"center",gap:8}}>
              <MetricDot value={Math.round(corr.phaseMood[p])} color={PHASE_COLORS[p].dot}/>
              <span style={{fontSize:13,fontWeight:600,color:T.ink}}>{corr.phaseMood[p]}</span>
            </div>
          </div>
        ))}
      </Card>

      <div style={{
        background:T.parchmentMid,borderRadius:12,padding:"16px",
        fontSize:12,color:T.inkLight,lineHeight:1.6,
        border:`0.5px solid ${T.border}`
      }}>
        This brief is generated from your personal data model — not population averages. It improves every cycle.
        Share with your gynecologist for fully contextualised care.
      </div>
    </div>
  );
}

function PassportScreen({ logs, currentCycle }) {
  const isUnlocked = currentCycle >= 4;
  const totalLogs = logs.length;
  const symptoms = [...new Set(logs.flatMap(l=>l.symptoms))];
  const avgEnergy = (logs.reduce((a,b)=>a+b.energy,0)/logs.length).toFixed(1);

  return (
    <div style={{padding:"24px 16px",display:"flex",flexDirection:"column",gap:20}}>
      <div>
        <h2 style={{fontSize:22,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif",margin:"0 0 4px"}}>Health Passport</h2>
        <p style={{fontSize:13,color:T.inkLight,margin:0}}>
          {isUnlocked?"Your portable health record":"Unlocks at Month 4"}
        </p>
      </div>

      {!isUnlocked ? (
        <Card style={{textAlign:"center",padding:"40px 24px"}}>
          <div style={{fontSize:48,marginBottom:16}}>🔒</div>
          <div style={{fontSize:15,fontWeight:600,color:T.inkMid,marginBottom:8}}>Locked until Month 4</div>
          <div style={{fontSize:13,color:T.inkLight,lineHeight:1.7}}>
            Continue logging through 3 complete cycles to unlock your portable health record — exportable to any physician.
          </div>
          <div style={{marginTop:20,height:4,background:T.border,borderRadius:2}}>
            <div style={{width:`${(currentCycle/4)*100}%`,height:"100%",background:T.bloom,borderRadius:2}}/>
          </div>
          <div style={{fontSize:11,color:T.inkLight,marginTop:6}}>Month {currentCycle} of 4</div>
        </Card>
      ) : (
        <>
          <Card style={{background:`linear-gradient(160deg,${T.sageLight},white)`,border:`1px solid ${T.sage}30`}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div>
                <div style={{fontSize:11,color:T.sage,fontWeight:600,letterSpacing:"0.06em",textTransform:"uppercase",marginBottom:6}}>
                  ✓ Passport Active
                </div>
                <div style={{fontSize:16,fontWeight:700,color:T.ink,fontFamily:"'Georgia',serif"}}>
                  {currentCycle} Cycles · {totalLogs} Data Points
                </div>
              </div>
              <button style={{
                background:T.sage,color:"white",border:"none",borderRadius:10,
                padding:"8px 16px",fontSize:12,fontWeight:600,cursor:"pointer"
              }}>Export PDF</button>
            </div>
          </Card>

          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
            <InsightCard icon="📊" title="Cycles" value={currentCycle} sub="complete" accent={T.sage}/>
            <InsightCard icon="📝" title="Log days" value={totalLogs} sub="entries" accent={T.bloom}/>
            <InsightCard icon="⚡" title="Avg energy" value={avgEnergy} sub="lifetime" accent={T.clay}/>
          </div>

          <Card>
            <div style={{fontSize:12,color:T.inkMid,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:12}}>Symptom History</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
              {symptoms.map(s=>(
                <span key={s} style={{
                  background:T.parchmentMid,color:T.inkMid,
                  padding:"5px 12px",borderRadius:20,fontSize:12,fontWeight:500,
                  border:`0.5px solid ${T.border}`
                }}>{s}</span>
              ))}
            </div>
          </Card>

          <Card>
            <div style={{fontSize:12,color:T.inkMid,fontWeight:700,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:12}}>Cycle Timeline</div>
            {Array.from({length:currentCycle},(_,i)=>{
              const cycleLogs = logs.filter(l=>l.cycle===i+1);
              const avg = cycleLogs.length ? cycleLogs.reduce((a,b)=>a+b.energy,0)/cycleLogs.length : 0;
              return (
                <div key={i} style={{marginBottom:10}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                    <span style={{fontSize:12,color:T.inkMid,fontWeight:600}}>Cycle {i+1}</span>
                    <span style={{fontSize:12,color:T.inkLight}}>avg energy {avg.toFixed(1)}</span>
                  </div>
                  <div style={{height:5,background:T.parchmentMid,borderRadius:2}}>
                    <div style={{
                      width:`${(avg/5)*100}%`,height:"100%",borderRadius:2,
                      background: i<3?T.sage:T.bloom
                    }}/>
                  </div>
                </div>
              );
            })}
            <div style={{display:"flex",gap:12,marginTop:8,fontSize:11,color:T.inkLight}}>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:T.sage,display:"inline-block"}}/> Baseline cycles</span>
              <span style={{display:"flex",alignItems:"center",gap:4}}><span style={{width:10,height:10,borderRadius:2,background:T.bloom,display:"inline-block"}}/> Insight cycles</span>
            </div>
          </Card>

          <div style={{
            background:T.parchmentMid,borderRadius:12,padding:"14px 16px",
            fontSize:12,color:T.inkLight,lineHeight:1.6,border:`0.5px solid ${T.border}`
          }}>
            This passport is a medical-grade record of your cycle history. Share it with your gynecologist, nutritionist, or GP for genuinely personalised clinical care.
          </div>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// NAV
// ─────────────────────────────────────────────
const NAV = [
  { id:"dashboard", icon:"⌂", label:"Home" },
  { id:"log", icon:"✎", label:"Log" },
  { id:"insights", icon:"✦", label:"Insights" },
  { id:"brief", icon:"📋", label:"Brief" },
  { id:"passport", icon:"◈", label:"Passport" },
];

// ─────────────────────────────────────────────
// APP ROOT
// ─────────────────────────────────────────────
export default function App() {
  const [onboarded, setOnboarded] = useState(false);
  const [screen, setScreen] = useState("dashboard");
  const [currentCycle, setCurrentCycle] = useState(5); // Default: Month 5 (insight phase)
  const [activeDay, setActiveDay] = useState(18);
  const [logs, setLogs] = useState(SEEDED_LOGS);

  const baseline = useMemo(()=>computeBaseline(logs),[logs]);

  function handleLog(entry) {
    setLogs(prev => {
      const filtered = prev.filter(l=>!(l.cycle===currentCycle&&l.dayInCycle===activeDay));
      const phase = getPhase(activeDay);
      const date = new Date(2025,0,1);
      date.setDate(date.getDate()+(currentCycle-1)*CYCLE_LENGTH+activeDay-1);
      return [...filtered,{cycle:currentCycle,dayInCycle:activeDay,date:date.toISOString().split("T")[0],phase,...entry}];
    });
  }

  if (!onboarded) return <Onboarding onComplete={()=>setOnboarded(true)}/>;

  const screenProps = { logs, baseline, currentCycle, activeDay, setScreen };

  return (
    <div style={{
      maxWidth:430,margin:"0 auto",
      fontFamily:"system-ui,-apple-system,sans-serif",
      background:T.parchment,minHeight:"100vh",
      paddingBottom:72,position:"relative"
    }}>
      {/* Cycle/Day controls */}
      <div style={{
        position:"sticky",top:0,zIndex:10,
        background:"white",borderBottom:`0.5px solid ${T.border}`,
        padding:"8px 16px",display:"flex",gap:16,alignItems:"center"
      }}>
        <div style={{flex:1,display:"flex",alignItems:"center",gap:6}}>
          <span style={{fontSize:11,color:T.inkLight,fontWeight:500}}>Month</span>
          <select value={currentCycle} onChange={e=>setCurrentCycle(Number(e.target.value))}
            style={{border:`0.5px solid ${T.border}`,borderRadius:6,padding:"3px 6px",fontSize:12,background:"white",color:T.ink}}>
            {[1,2,3,4,5,6].map(c=><option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div style={{flex:1,display:"flex",alignItems:"center",gap:6}}>
          <span style={{fontSize:11,color:T.inkLight,fontWeight:500}}>Day</span>
          <select value={activeDay} onChange={e=>setActiveDay(Number(e.target.value))}
            style={{border:`0.5px solid ${T.border}`,borderRadius:6,padding:"3px 6px",fontSize:12,background:"white",color:T.ink}}>
            {Array.from({length:28},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}
          </select>
        </div>
        <div style={{
          fontSize:10,color:T.bloom,fontWeight:600,
          background:T.bloomLight,borderRadius:6,padding:"4px 8px",
          border:`0.5px solid ${T.bloomMid}`,letterSpacing:"0.04em"
        }}>
          {currentCycle>=4?"INSIGHT":"OBSERVE"}
        </div>
      </div>

      {/* Screen */}
      {screen==="dashboard" && <Dashboard {...screenProps}/>}
      {screen==="log" && <LoggingScreen {...screenProps} onLog={handleLog}/>}
      {screen==="insights" && <InsightsScreen {...screenProps}/>}
      {screen==="brief" && <HealthBriefScreen {...screenProps}/>}
      {screen==="passport" && <PassportScreen {...screenProps}/>}

      {/* Bottom nav */}
      <div style={{
        position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",
        width:"100%",maxWidth:430,
        background:"rgba(250,248,244,0.95)",borderTop:`0.5px solid ${T.border}`,
        display:"flex",padding:"8px 0 12px",backdropFilter:"blur(8px)"
      }}>
        {NAV.map(({id,icon,label})=>(
          <button key={id} onClick={()=>setScreen(id)} style={{
            flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:3,
            background:"none",border:"none",cursor:"pointer",
            color: screen===id?T.bloom:T.inkLight,
            transition:"color 0.15s"
          }}>
            <span style={{fontSize:18,lineHeight:1}}>{icon}</span>
            <span style={{fontSize:10,fontWeight:600,letterSpacing:"0.03em"}}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
