"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Button from "@/components/_ui/button";
import { CopyButton, ErrorBanner, Field, Segmented, StatCard, fieldCls, monoCls } from "./panel-shared";

/* ------------------------------------------------------------------ */
/* 1. Unit Converter (12 categories)                                   */
/* ------------------------------------------------------------------ */

type UnitDef = { id: string; label: string; toBase: (v: number) => number; fromBase: (v: number) => number };
const lin = (id: string, label: string, factor: number): UnitDef => ({
  id,
  label,
  toBase: (v) => v * factor,
  fromBase: (v) => v / factor,
});

const UNIT_GROUPS: Record<string, { name: string; units: UnitDef[] }> = {
  length: {
    name: "Length",
    units: [
      lin("m", "Meters (m)", 1),
      lin("km", "Kilometers (km)", 1000),
      lin("cm", "Centimeters (cm)", 0.01),
      lin("mm", "Millimeters (mm)", 0.001),
      lin("mi", "Miles (mi)", 1609.344),
      lin("yd", "Yards (yd)", 0.9144),
      lin("ft", "Feet (ft)", 0.3048),
      lin("in", "Inches (in)", 0.0254),
      lin("nmi", "Nautical Miles", 1852),
    ],
  },
  weight: {
    name: "Weight / Mass",
    units: [
      lin("kg", "Kilograms (kg)", 1),
      lin("g", "Grams (g)", 0.001),
      lin("mg", "Milligrams (mg)", 1e-6),
      lin("lb", "Pounds (lb)", 0.45359237),
      lin("oz", "Ounces (oz)", 0.0283495231),
      lin("t", "Metric Tonnes (t)", 1000),
      lin("st", "Stones (st)", 6.35029318),
    ],
  },
  temperature: {
    name: "Temperature",
    units: [
      { id: "c", label: "Celsius (°C)", toBase: (v) => v, fromBase: (v) => v },
      { id: "f", label: "Fahrenheit (°F)", toBase: (v) => ((v - 32) * 5) / 9, fromBase: (v) => (v * 9) / 5 + 32 },
      { id: "k", label: "Kelvin (K)", toBase: (v) => v - 273.15, fromBase: (v) => v + 273.15 },
    ],
  },
  data: {
    name: "Data Storage",
    units: [
      lin("b", "Bytes (B)", 1),
      lin("kb", "Kilobytes (KB)", 1024),
      lin("mb", "Megabytes (MB)", 1024 ** 2),
      lin("gb", "Gigabytes (GB)", 1024 ** 3),
      lin("tb", "Terabytes (TB)", 1024 ** 4),
      lin("bit", "Bits (b)", 0.125),
      lin("mbps", "Megabits (Mb)", 125000),
    ],
  },
  area: {
    name: "Area",
    units: [
      lin("sqm", "Square Meters (m²)", 1),
      lin("sqkm", "Square Kilometers (km²)", 1e6),
      lin("sqft", "Square Feet (ft²)", 0.09290304),
      lin("sqyd", "Square Yards (yd²)", 0.83612736),
      lin("acre", "Acres", 4046.8564224),
      lin("ha", "Hectares (ha)", 10000),
    ],
  },
  volume: {
    name: "Volume",
    units: [
      lin("l", "Liters (L)", 1),
      lin("ml", "Milliliters (mL)", 0.001),
      lin("gal", "US Gallons (gal)", 3.785411784),
      lin("qt", "US Quarts (qt)", 0.946352946),
      lin("cup", "US Cups", 0.2365882365),
      lin("floz", "US Fluid Ounces", 0.0295735296),
      lin("m3", "Cubic Meters (m³)", 1000),
    ],
  },
  speed: {
    name: "Speed",
    units: [
      lin("kmh", "km/h", 1 / 3.6),
      lin("mph", "mph", 0.44704),
      lin("ms", "m/s", 1),
      lin("kn", "Knots (kn)", 0.514444),
      lin("mach", "Mach", 343),
    ],
  },
  time: {
    name: "Time",
    units: [
      lin("s", "Seconds (s)", 1),
      lin("ms", "Milliseconds (ms)", 0.001),
      lin("min", "Minutes (min)", 60),
      lin("hr", "Hours (h)", 3600),
      lin("day", "Days", 86400),
      lin("wk", "Weeks", 604800),
      lin("yr", "Years (365d)", 31536000),
    ],
  },
  pressure: {
    name: "Pressure",
    units: [
      lin("pa", "Pascals (Pa)", 1),
      lin("kpa", "Kilopascals (kPa)", 1000),
      lin("bar", "Bar", 100000),
      lin("psi", "PSI", 6894.757),
      lin("atm", "Atmospheres (atm)", 101325),
    ],
  },
  energy: {
    name: "Energy",
    units: [
      lin("j", "Joules (J)", 1),
      lin("kj", "Kilojoules (kJ)", 1000),
      lin("kcal", "Kilocalories (kcal)", 4184),
      lin("kwh", "Kilowatt-hours (kWh)", 3.6e6),
      lin("btu", "BTU", 1055.056),
    ],
  },
  power: {
    name: "Power",
    units: [
      lin("w", "Watts (W)", 1),
      lin("kw", "Kilowatts (kW)", 1000),
      lin("hp", "Horsepower (hp)", 745.699872),
    ],
  },
  angle: {
    name: "Angle",
    units: [
      lin("deg", "Degrees (°)", 1),
      lin("rad", "Radians (rad)", 180 / Math.PI),
      lin("grad", "Gradians (grad)", 0.9),
      lin("turn", "Turns", 360),
    ],
  },
};

function fmtNum(n: number) {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) !== 0 && (Math.abs(n) >= 1e9 || Math.abs(n) < 1e-5)) return n.toExponential(5);
  return Number(n.toPrecision(8)).toString();
}

function UnitConverter() {
  const [group, setGroup] = useState("length");
  const units = UNIT_GROUPS[group].units;
  const [fromId, setFromId] = useState(units[0].id);
  const [toId, setToId] = useState(units[1].id);
  const [val, setVal] = useState("1");

  const fromUnit = units.find((u) => u.id === fromId) ?? units[0];
  const toUnit = units.find((u) => u.id === toId) ?? units[1] ?? units[0];
  const num = Number(val);
  const baseVal = Number.isFinite(num) ? fromUnit.toBase(num) : NaN;
  const converted = Number.isFinite(baseVal) ? toUnit.fromBase(baseVal) : NaN;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(UNIT_GROUPS).map(([k, g]) => (
          <Button
            key={k}
            size="xs"
            variant={group === k ? "primary" : "secondary"}
            onClick={() => {
              setGroup(k);
              setFromId(g.units[0].id);
              setToId(g.units[1]?.id ?? g.units[0].id);
            }}
          >
            {g.name}
          </Button>
        ))}
      </div>

      <div className="grid items-end gap-3 sm:grid-cols-12">
        <div className="sm:col-span-5">
          <Field label="From">
            <div className="flex flex-col gap-2">
              <input type="number" value={val} onChange={(e) => setVal(e.target.value)} className={monoCls} />
              <select value={fromUnit.id} onChange={(e) => setFromId(e.target.value)} className={fieldCls}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </Field>
        </div>
        <div className="flex justify-center sm:col-span-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              setFromId(toUnit.id);
              setToId(fromUnit.id);
            }}
          >
            ⇄ Swap
          </Button>
        </div>
        <div className="sm:col-span-5">
          <Field label="To" aside={<CopyButton text={fmtNum(converted)} />}>
            <div className="flex flex-col gap-2">
              <input readOnly value={fmtNum(converted)} className={`${monoCls} font-semibold`} />
              <select value={toUnit.id} onChange={(e) => setToId(e.target.value)} className={fieldCls}>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </Field>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {units.map((u) => (
          <div key={u.id} className="flex flex-col rounded-lg border border-border bg-background px-3 py-2">
            <span className="text-[11px] text-muted-foreground">{u.label}</span>
            <span className="font-mono text-[13.5px] font-semibold tabular-nums text-foreground">
              {Number.isFinite(baseVal) ? fmtNum(u.fromBase(baseVal)) : "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Scientific Calculator (safe recursive-descent parser, no eval)   */
/* ------------------------------------------------------------------ */

function evalMath(expr: string, deg: boolean): number {
  const s = expr.replace(/\s+/g, "").replace(/π/g, "pi").replace(/×/g, "*").replace(/÷/g, "/");
  let i = 0;
  const toRad = (x: number) => (deg ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (deg ? (x * 180) / Math.PI : x);

  const parseExpr = (): number => {
    let v = parseTerm();
    while (i < s.length && (s[i] === "+" || s[i] === "-")) {
      const op = s[i++];
      const rhs = parseTerm();
      v = op === "+" ? v + rhs : v - rhs;
    }
    return v;
  };
  const parseTerm = (): number => {
    let v = parsePower();
    while (i < s.length && (s[i] === "*" || s[i] === "/" || s[i] === "%")) {
      const op = s[i++];
      const rhs = parsePower();
      v = op === "*" ? v * rhs : op === "/" ? v / rhs : v % rhs;
    }
    return v;
  };
  const parsePower = (): number => {
    let v = parseUnary();
    if (i < s.length && s[i] === "^") {
      i++;
      v = Math.pow(v, parsePower());
    }
    return v;
  };
  const parseUnary = (): number => {
    if (s[i] === "+") {
      i++;
      return parseUnary();
    }
    if (s[i] === "-") {
      i++;
      return -parseUnary();
    }
    return parsePostfix();
  };
  const parsePostfix = (): number => {
    let v = parsePrimary();
    while (s[i] === "!") {
      i++;
      if (v < 0 || !Number.isInteger(v) || v > 170) throw new Error("Factorial requires an integer from 0 to 170.");
      let f = 1;
      for (let k = 2; k <= v; k++) f *= k;
      v = f;
    }
    return v;
  };
  const parsePrimary = (): number => {
    if (s[i] === "(") {
      i++;
      const v = parseExpr();
      if (s[i] !== ")") throw new Error("Missing closing parenthesis.");
      i++;
      return v;
    }
    const numMatch = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
    if (numMatch) {
      i += numMatch[0].length;
      return Number(numMatch[0]);
    }
    const idMatch = /^[a-zA-Z]+/.exec(s.slice(i));
    if (idMatch) {
      const name = idMatch[0].toLowerCase();
      i += idMatch[0].length;
      if (name === "pi") return Math.PI;
      if (name === "e") return Math.E;
      if (s[i] !== "(") throw new Error(`Expected '(' after ${name}`);
      i++;
      const arg = parseExpr();
      if (s[i] !== ")") throw new Error(`Missing ')' after ${name}`);
      i++;
      const fns: Record<string, (x: number) => number> = {
        sin: (x) => Math.sin(toRad(x)),
        cos: (x) => Math.cos(toRad(x)),
        tan: (x) => Math.tan(toRad(x)),
        asin: (x) => fromRad(Math.asin(x)),
        acos: (x) => fromRad(Math.acos(x)),
        atan: (x) => fromRad(Math.atan(x)),
        sqrt: Math.sqrt,
        cbrt: Math.cbrt,
        abs: Math.abs,
        ln: Math.log,
        log: Math.log10,
        exp: Math.exp,
        floor: Math.floor,
        ceil: Math.ceil,
        round: Math.round,
      };
      if (!(name in fns)) throw new Error(`Unknown function: ${name}`);
      return fns[name](arg);
    }
    throw new Error(`Unexpected token near "${s.slice(i, i + 8)}"`);
  };

  if (!s) return 0;
  const ans = parseExpr();
  if (i < s.length) throw new Error(`Unexpected character "${s[i]}"`);
  return ans;
}

function ScientificCalculator() {
  const [expr, setExpr] = useState("sin(30) + sqrt(144) * 2");
  const [deg, setDeg] = useState(true);
  const [history, setHistory] = useState<Array<{ expr: string; ans: string }>>([]);

  const { ans, err } = useMemo(() => {
    if (!expr.trim()) return { ans: "", err: "" };
    try {
      const v = evalMath(expr, deg);
      return { ans: fmtNum(v), err: "" };
    } catch (e) {
      return { ans: "", err: e instanceof Error ? e.message : "Invalid expression" };
    }
  }, [expr, deg]);

  const append = (tok: string) => setExpr((e) => e + tok);
  const commit = () => {
    if (!ans || !expr.trim()) return;
    setHistory((h) => [{ expr, ans }, ...h].slice(0, 10));
    setExpr(ans);
  };

  const keys = [
    ["sin(", "cos(", "tan(", "sqrt(", "(", ")"],
    ["ln(", "log(", "pi", "e", "^", "!"],
    ["7", "8", "9", "/", "C", "⌫"],
    ["4", "5", "6", "*", "abs(", "%"],
    ["1", "2", "3", "-", "0", "."],
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Segmented
          label="Angle unit"
          value={deg ? "deg" : "rad"}
          onChange={(v) => setDeg(v === "deg")}
          options={[
            { value: "deg", label: "DEG" },
            { value: "rad", label: "RAD" },
          ]}
        />
        <CopyButton text={ans} label="Copy result" />
      </div>

      <div className="rounded-xl border border-border bg-background p-3.5">
        <input
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && commit()}
          placeholder="Type an expression like (2 + 3)^4 / 5"
          className="w-full bg-transparent font-mono text-[15px] text-foreground outline-none"
        />
        <div className="mt-2 flex items-baseline justify-between border-t border-border pt-2">
          <span className="text-[11px] text-muted-foreground">Result</span>
          <span className="font-mono text-[24px] font-semibold tabular-nums text-primary">{ans || "—"}</span>
        </div>
      </div>

      <ErrorBanner message={err} />

      <div className="grid grid-cols-6 gap-1.5">
        {keys.flat().map((k) => (
          <Button
            key={k}
            size="sm"
            variant="secondary"
            onClick={() => {
              if (k === "C") setExpr("");
              else if (k === "⌫") setExpr((e) => e.slice(0, -1));
              else append(k);
            }}
          >
            {k}
          </Button>
        ))}
        <Button size="sm" variant="secondary" onClick={() => append("+")} className="col-span-2">
          +
        </Button>
        <Button size="sm" variant="primary" onClick={commit} className="col-span-4">
          = Evaluate & Save
        </Button>
      </div>

      {history.length > 0 && (
        <div className="flex flex-col gap-1">
          <span className="text-[12px] font-medium text-muted-foreground">History</span>
          <ul className="divide-y divide-border rounded-xl border border-border bg-background text-[12.5px]">
            {history.map((h, i) => (
              <li key={i} className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono">
                <button type="button" onClick={() => setExpr(h.expr)} className="min-w-0 truncate text-left text-muted-foreground hover:text-foreground">
                  {h.expr}
                </button>
                <span className="shrink-0 font-semibold text-foreground">= {h.ans}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Date Difference & Age Calculator                                 */
/* ------------------------------------------------------------------ */

function DateDiffCalculator() {
  const today = new Date().toISOString().slice(0, 10);
  const [start, setStart] = useState("2000-01-15");
  const [end, setEnd] = useState(today);
  const [addDays, setAddDays] = useState(90);

  const diff = useMemo(() => {
    const a = new Date(start + "T00:00:00");
    const b = new Date(end + "T00:00:00");
    if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
    const [d1, d2] = a <= b ? [a, b] : [b, a];
    let years = d2.getFullYear() - d1.getFullYear();
    let months = d2.getMonth() - d1.getMonth();
    let days = d2.getDate() - d1.getDate();
    if (days < 0) {
      months--;
      days += new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
    }
    if (months < 0) {
      years--;
      months += 12;
    }
    const totalDays = Math.round((d2.getTime() - d1.getTime()) / 86400000);
    let workdays = 0;
    if (totalDays <= 40000) {
      const cur = new Date(d1);
      for (let k = 0; k < totalDays; k++) {
        const dow = cur.getDay();
        if (dow !== 0 && dow !== 6) workdays++;
        cur.setDate(cur.getDate() + 1);
      }
    }
    return { years, months, days, totalDays, weeks: (totalDays / 7).toFixed(1), workdays };
  }, [start, end]);

  const shifted = useMemo(() => {
    const d = new Date(end + "T00:00:00");
    if (Number.isNaN(d.getTime())) return "";
    d.setDate(d.getDate() + addDays);
    return d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }, [end, addDays]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Start date (or birthdate)">
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={fieldCls} />
        </Field>
        <Field label="End date">
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} className={fieldCls} />
        </Field>
      </div>
      {diff && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <StatCard label="Exact Duration" value={`${diff.years}y ${diff.months}m ${diff.days}d`} />
          <StatCard label="Total Days" value={diff.totalDays.toLocaleString()} />
          <StatCard label="Total Weeks" value={diff.weeks} />
          <StatCard label="Weekdays (Mon–Fri)" value={diff.workdays.toLocaleString()} />
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-secondary/30 p-3.5">
        <div className="w-40">
          <Field label="Add / subtract days from End Date">
            <input type="number" value={addDays} onChange={(e) => setAddDays(Number(e.target.value) || 0)} className={fieldCls} />
          </Field>
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-[11px] text-muted-foreground">Resulting date</span>
          <span className="text-[15px] font-semibold text-foreground">{shifted || "—"}</span>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. World Clock & Timezone Converter                                 */
/* ------------------------------------------------------------------ */

const ZONES = [
  { label: "UTC", tz: "UTC" },
  { label: "India (IST)", tz: "Asia/Kolkata" },
  { label: "New York (EST/EDT)", tz: "America/New_York" },
  { label: "San Francisco (PST/PDT)", tz: "America/Los_Angeles" },
  { label: "London (GMT/BST)", tz: "Europe/London" },
  { label: "Berlin / Paris (CET)", tz: "Europe/Berlin" },
  { label: "Dubai (GST)", tz: "Asia/Dubai" },
  { label: "Singapore (SGT)", tz: "Asia/Singapore" },
  { label: "Tokyo (JST)", tz: "Asia/Tokyo" },
  { label: "Sydney (AEST)", tz: "Australia/Sydney" },
];

function TimezoneConverter() {
  const [live, setLive] = useState(true);
  const [dateTime, setDateTime] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [tick, setTick] = useState(() => Date.now());

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(id);
  }, [live]);

  const refDate = live ? new Date(tick) : new Date(dateTime);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Segmented
          label="Mode"
          value={live ? "live" : "custom"}
          onChange={(v) => setLive(v === "live")}
          options={[
            { value: "live", label: "Live World Clock" },
            { value: "custom", label: "Pick Custom Time" },
          ]}
        />
        {!live && (
          <input type="datetime-local" value={dateTime} onChange={(e) => setDateTime(e.target.value)} className={`${fieldCls} w-auto`} />
        )}
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {ZONES.map((z) => {
          const timeStr = Number.isNaN(refDate.getTime())
            ? "—"
            : new Intl.DateTimeFormat(undefined, { timeZone: z.tz, hour: "2-digit", minute: "2-digit", second: live ? "2-digit" : undefined, hour12: true }).format(refDate);
          const dayStr = Number.isNaN(refDate.getTime())
            ? ""
            : new Intl.DateTimeFormat(undefined, { timeZone: z.tz, weekday: "short", month: "short", day: "numeric" }).format(refDate);
          return (
            <div key={z.tz} className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3.5 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-foreground">{z.label}</p>
                <p className="truncate text-[11.5px] text-muted-foreground">{dayStr}</p>
              </div>
              <span className="shrink-0 font-mono text-[15px] font-semibold tabular-nums text-primary sm:text-[16px]">{timeStr}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Pomodoro Timer & Stopwatch                                       */
/* ------------------------------------------------------------------ */

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    /* audio blocked */
  }
}

function PomodoroTimer() {
  const [tab, setTab] = useState<"focus" | "short" | "long" | "stopwatch">("focus");
  const durations = { focus: 25 * 60, short: 5 * 60, long: 15 * 60 };
  const [secs, setSecs] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [laps, setLaps] = useState<string[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!running) return;
    timerRef.current = window.setInterval(() => {
      setSecs((prev) => {
        if (tab === "stopwatch") return prev + 1;
        if (prev <= 1) {
          setRunning(false);
          playChime();
          if (tab === "focus") setSessions((s) => s + 1);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [running, tab]);

  const switchTab = (next: typeof tab) => {
    setRunning(false);
    setTab(next);
    setSecs(next === "stopwatch" ? 0 : durations[next]);
    setLaps([]);
  };

  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");

  return (
    <div className="flex flex-col items-center gap-5 py-2">
      <Segmented
        label="Timer mode"
        value={tab}
        onChange={switchTab}
        options={[
          { value: "focus", label: "Focus (25m)" },
          { value: "short", label: "Short Break (5m)" },
          { value: "long", label: "Long Break (15m)" },
          { value: "stopwatch", label: "Stopwatch" },
        ]}
      />
      <div className="font-mono text-[56px] font-bold tabular-nums tracking-tight text-foreground" aria-live="polite">
        {mm}:{ss}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" onClick={() => setRunning((r) => !r)}>
          {running ? "Pause" : "Start"}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => switchTab(tab)}>
          Reset
        </Button>
        {tab === "stopwatch" && running && (
          <Button size="sm" variant="secondary" onClick={() => setLaps((l) => [`${mm}:${ss}`, ...l])}>
            Lap
          </Button>
        )}
      </div>
      <p className="text-[12px] text-muted-foreground">Completed focus sessions today: {sessions}</p>
      {laps.length > 0 && (
        <ul className="w-full max-w-xs divide-y divide-border rounded-xl border border-border bg-background text-[12.5px]">
          {laps.map((l, i) => (
            <li key={i} className="flex justify-between px-3 py-1.5 font-mono">
              <span className="text-muted-foreground">Lap {laps.length - i}</span>
              <span>{l}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. BMI & Daily Calorie (TDEE) Calculator                            */
/* ------------------------------------------------------------------ */

function BmiCalorieCalculator() {
  const [weightKg, setWeightKg] = useState(70);
  const [heightCm, setHeightCm] = useState(175);
  const [age, setAge] = useState(26);
  const [sex, setSex] = useState<"male" | "female">("male");
  const [activity, setActivity] = useState(1.55);

  const bmi = heightCm > 0 ? weightKg / Math.pow(heightCm / 100, 2) : 0;
  const category = bmi < 18.5 ? "Underweight" : bmi < 25 ? "Healthy" : bmi < 30 ? "Overweight" : "Obese";
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const tdee = bmr * activity;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Weight (kg)">
          <input type="number" min={20} max={300} value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Height (cm)">
          <input type="number" min={80} max={250} value={heightCm} onChange={(e) => setHeightCm(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Age">
          <input type="number" min={10} max={100} value={age} onChange={(e) => setAge(Number(e.target.value) || 0)} className={fieldCls} />
        </Field>
        <Field label="Sex">
          <select value={sex} onChange={(e) => setSex(e.target.value as "male" | "female")} className={fieldCls}>
            <option value="male">Male</option>
            <option value="female">Female</option>
          </select>
        </Field>
      </div>
      <Field label="Activity level">
        <select value={activity} onChange={(e) => setActivity(Number(e.target.value))} className={fieldCls}>
          <option value={1.2}>Sedentary (little or no exercise)</option>
          <option value={1.375}>Lightly active (1–3 days/week)</option>
          <option value={1.55}>Moderately active (3–5 days/week)</option>
          <option value={1.725}>Very active (6–7 days/week)</option>
          <option value={1.9}>Athlete / physical job</option>
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard label="BMI" value={bmi.toFixed(1)} sub={category} />
        <StatCard label="BMR (Rest)" value={`${Math.round(bmr)} kcal`} />
        <StatCard label="Maintenance (TDEE)" value={`${Math.round(tdee)} kcal`} />
        <StatCard label="Mild Cut (−400)" value={`${Math.round(tdee - 400)} kcal`} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Aspect Ratio & Pixel Calculator                                  */
/* ------------------------------------------------------------------ */

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

function AspectRatioCalculator() {
  const [w, setW] = useState(1920);
  const [h, setH] = useState(1080);
  const [targetW, setTargetW] = useState(1280);

  const g = gcd(w, h);
  const rw = Math.round(w / g);
  const rh = Math.round(h / g);
  const targetH = w > 0 ? Math.round((targetW * h) / w) : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-1.5">
        {[
          ["16:9 HD", 1920, 1080],
          ["4:3", 1600, 1200],
          ["1:1 Square", 1080, 1080],
          ["4:5 Portrait", 1080, 1350],
          ["9:16 Vertical", 1080, 1920],
          ["21:9 Ultrawide", 2560, 1080],
        ].map(([lbl, pw, ph]) => (
          <Button
            key={String(lbl)}
            size="xs"
            variant="secondary"
            onClick={() => {
              setW(Number(pw));
              setH(Number(ph));
            }}
          >
            {lbl}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Width (px)">
          <input type="number" min={1} value={w} onChange={(e) => setW(Math.max(1, Number(e.target.value) || 1))} className={fieldCls} />
        </Field>
        <Field label="Height (px)">
          <input type="number" min={1} value={h} onChange={(e) => setH(Math.max(1, Number(e.target.value) || 1))} className={fieldCls} />
        </Field>
        <StatCard label="Aspect Ratio" value={`${rw}:${rh}`} sub={`Decimal: ${(w / h).toFixed(3)}`} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Scale to width (px)">
          <input type="number" min={1} value={targetW} onChange={(e) => setTargetW(Math.max(1, Number(e.target.value) || 1))} className={fieldCls} />
        </Field>
        <StatCard label="Matching Height" value={`${targetW} × ${targetH} px`} sub={`CSS: aspect-ratio: ${rw} / ${rh};`} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Number Base & Roman Numeral Converter                            */
/* ------------------------------------------------------------------ */

function toRoman(num: number): string {
  if (!Number.isInteger(num) || num <= 0 || num > 3999) return "1–3999 only";
  const map: Array<[number, string]> = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let n = num, out = "";
  for (const [v, sym] of map) {
    while (n >= v) {
      out += sym;
      n -= v;
    }
  }
  return out;
}

function NumberBaseConverter() {
  const [input, setInput] = useState("2026");
  const [base, setBase] = useState<2 | 8 | 10 | 16>(10);

  const parsed = useMemo<
    { error: string } | { bin: string; oct: string; dec: string; hex: string; roman: string } | null
  >(() => {
    const clean = input.trim().replace(/^0[xbo]/i, "");
    if (!clean) return null;
    const validRe = base === 2 ? /^[01]+$/ : base === 8 ? /^[0-7]+$/ : base === 10 ? /^\d+$/ : /^[0-9a-fA-F]+$/;
    if (!validRe.test(clean)) return { error: `Invalid base-${base} number.` };
    const n = parseInt(clean, base);
    if (!Number.isSafeInteger(n)) return { error: "Number exceeds safe integer precision." };
    return {
      bin: n.toString(2),
      oct: n.toString(8),
      dec: n.toString(10),
      hex: n.toString(16).toUpperCase(),
      roman: toRoman(n),
    };
  }, [input, base]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Input base"
          value={String(base) as "2" | "8" | "10" | "16"}
          onChange={(v) => setBase(Number(v) as 2 | 8 | 10 | 16)}
          options={[
            { value: "10", label: "Decimal (10)" },
            { value: "16", label: "Hex (16)" },
            { value: "2", label: "Binary (2)" },
            { value: "8", label: "Octal (8)" },
          ]}
        />
      </div>
      <Field label={`Input (base ${base})`}>
        <input value={input} onChange={(e) => setInput(e.target.value)} className={monoCls} />
      </Field>
      {parsed && "error" in parsed && parsed.error ? (
        <ErrorBanner message={parsed.error} />
      ) : parsed && "bin" in parsed ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            ["Binary (Base 2)", parsed.bin],
            ["Octal (Base 8)", parsed.oct],
            ["Decimal (Base 10)", parsed.dec],
            ["Hexadecimal (Base 16)", `0x${parsed.hex}`],
            ["Roman Numerals", parsed.roman],
          ].map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-2 overflow-hidden rounded-xl border border-border bg-background px-3 py-2">
              <div className="min-w-0 flex-1">
                <span className="block text-[11px] text-muted-foreground">{k}</span>
                <code className="block truncate font-mono text-[13.5px] font-semibold text-foreground" title={v}>{v}</code>
              </div>
              <div className="shrink-0">
                <CopyButton text={v} />
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export const UTILITY_PANEL_TOOLS = {
  "unit-converter": UnitConverter,
  "scientific-calculator": ScientificCalculator,
  "date-diff-calculator": DateDiffCalculator,
  "timezone-converter": TimezoneConverter,
  "pomodoro-timer": PomodoroTimer,
  "bmi-calorie-calculator": BmiCalorieCalculator,
  "aspect-ratio-calculator": AspectRatioCalculator,
  "number-base-converter": NumberBaseConverter,
};
