import React, { useState, useCallback } from 'react';
import {
  Button, Typography, Slider, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Paper, Box, Divider,
  Tabs, Tab, TextField, Chip, IconButton, Tooltip,
  LinearProgress, Select, MenuItem, FormControl, InputLabel,
  Card, CardContent, Badge, Switch, FormControlLabel,
  Alert, Snackbar, Grid,
} from '@mui/material';

// ─── Mock data ────────────────────────────────────────────────────────────────
const SUBJECTS = [
  { id: 'sub-101', name: 'Patient A', age: 67, sex: 'M', sessions: 2, anomalyScore: 0.82, status: 'Flagged', wmh: 3, cmb: 1, lacunes: 2 },
  { id: 'sub-102', name: 'Patient B', age: 54, sex: 'F', sessions: 1, anomalyScore: 0.21, status: 'Normal', wmh: 0, cmb: 0, lacunes: 0 },
  { id: 'sub-103', name: 'Patient C', age: 71, sex: 'M', sessions: 3, anomalyScore: 0.94, status: 'Critical', wmh: 3, cmb: 3, lacunes: 2 },
  { id: 'sub-104', name: 'Patient D', age: 45, sex: 'F', sessions: 2, anomalyScore: 0.38, status: 'Monitor', wmh: 1, cmb: 0, lacunes: 0 },
  { id: 'sub-105', name: 'Patient E', age: 60, sex: 'M', sessions: 1, anomalyScore: 0.55, status: 'Monitor', wmh: 2, cmb: 0, lacunes: 1 },
  { id: 'sub-106', name: 'Patient F', age: 79, sex: 'F', sessions: 4, anomalyScore: 0.91, status: 'Critical', wmh: 3, cmb: 2, lacunes: 2 },
];

const MODALITIES = ['T1w', 'T2w', 'FLAIR', 'DWI'];
const VIEWS = ['Axial', 'Sagittal', 'Coronal'];
const OVERLAYS = ['Lesion Map', 'WMH Mask', 'Lacune Mask', 'CMB Mask'];

const SCORE_COLORS = { Critical: '#d32f2f', Flagged: '#f57c00', Monitor: '#1976d2', Normal: '#388e3c' };

const cadamritItems = [
  { id: 'wmh',  label: 'White Matter Hyperintensities (WMH)', grades: ['0','1','2','3'] },
  { id: 'pvh',  label: 'Periventricular WMH (PVH)', grades: ['0','1','2','3'] },
  { id: 'lac',  label: 'Lacunes', grades: ['0','1','2','3'] },
  { id: 'cmb',  label: 'Cerebral Microbleeds (CMB)', grades: ['0','1','2','3'] },
  { id: 'dpvs', label: 'Dilated Perivascular Spaces (dPVS)', grades: ['0','1','2','3'] },
  { id: 'ca',   label: 'Cortical Atrophy', grades: ['0','1','2','3'] },
  { id: 'inf',  label: 'Infarcts', grades: ['None','Single','Multiple'] },
];

// ─── SVG Mini Brain slice placeholder ─────────────────────────────────────────
function BrainSlice({ view, modality, slice, brightness, contrast, overlays, activeOverlay }) {
  const hue = { T1w: 30, T2w: 200, FLAIR: 260, DWI: 120 }[modality] || 0;
  const bright = 0.4 + (brightness / 100) * 0.8;
  const cont  = 0.5 + (contrast  / 100) * 1.5;

  const ellipseRx = view === 'Sagittal' ? 90 : 110;
  const ellipseRy = view === 'Coronal'  ? 90 : 100;
  const fillOpacity = Math.min(1, bright * cont);

  // Simulated lesion blobs that shift with slice
  const blobs = [
    { cx: 140 + (slice % 20), cy: 120, rx: 12, ry: 8, color: '#ff5252' },
    { cx: 180 - (slice % 15), cy: 160, rx: 8,  ry: 5, color: '#ff9800' },
    { cx: 120 + (slice % 10), cy: 150, rx: 6,  ry: 4, color: '#ff5252' },
  ];

  return (
    <svg width="100%" height="100%" viewBox="0 0 280 220" style={{ background: '#000', borderRadius: 4 }}>
      {/* Brain outline */}
      <ellipse cx="140" cy="110" rx={ellipseRx} ry={ellipseRy}
        fill={`hsla(${hue},20%,${Math.round(fillOpacity * 35)}%,1)`}
        stroke={`hsl(${hue},40%,60%)`} strokeWidth="2" />
      {/* Gyri texture */}
      {[0.6,0.75,0.88].map((r,i) => (
        <ellipse key={i} cx="140" cy="110" rx={ellipseRx*r} ry={ellipseRy*r}
          fill="none" stroke={`hsla(${hue},30%,55%,0.3)`} strokeWidth="1" />
      ))}
      {/* Corpus callosum */}
      <path d="M 95 105 Q 140 85 185 105" fill="none" stroke={`hsl(${hue},50%,70%)`} strokeWidth="2.5" />
      {/* Ventricles */}
      <ellipse cx="125" cy="112" rx="12" ry="18" fill={`hsla(${hue},60%,80%,0.4)`} />
      <ellipse cx="155" cy="112" rx="12" ry="18" fill={`hsla(${hue},60%,80%,0.4)`} />
      {/* Lesion overlays */}
      {(overlays.length > 0 || activeOverlay) && blobs.map((b, i) => (
        <ellipse key={i} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry}
          fill={b.color} fillOpacity="0.7" stroke="#fff" strokeWidth="0.5" />
      ))}
      {/* View label */}
      <text x="8" y="18" fill="#aaa" fontSize="10">{view} | Slice {slice} | {modality}</text>
      {/* Scale bar */}
      <line x1="220" y1="205" x2="260" y2="205" stroke="#aaa" strokeWidth="1.5" />
      <text x="230" y="215" fill="#aaa" fontSize="8">10mm</text>
    </svg>
  );
}

// ─── SVG Bar chart ─────────────────────────────────────────────────────────────
function AnomalyBarChart({ subjects }) {
  const w = 480, h = 160, padL = 50, padB = 30, padT = 16, padR = 16;
  const plotW = w - padL - padR;
  const plotH = h - padB - padT;
  const barW  = plotW / subjects.length * 0.6;
  const gap   = plotW / subjects.length;

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ overflow: 'visible' }}>
      {/* axes */}
      <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#555" strokeWidth="1" />
      <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#555" strokeWidth="1" />
      {/* y-grid + labels */}
      {[0, 0.25, 0.5, 0.75, 1].map(v => {
        const y = padT + plotH * (1 - v);
        return (
          <g key={v}>
            <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#333" strokeWidth="0.5" strokeDasharray="3,3" />
            <text x={padL - 4} y={y + 4} textAnchor="end" fontSize="9" fill="#888">{v.toFixed(2)}</text>
          </g>
        );
      })}
      {/* bars */}
      {subjects.map((s, i) => {
        const barH = plotH * s.anomalyScore;
        const x    = padL + gap * i + gap * 0.2;
        const y    = h - padB - barH;
        const color = SCORE_COLORS[s.status] || '#1976d2';
        return (
          <g key={s.id}>
            <rect x={x} y={y} width={barW} height={barH} fill={color} rx="2" fillOpacity="0.85" />
            <text x={x + barW / 2} y={h - padB + 14} textAnchor="middle" fontSize="8" fill="#aaa">{s.id.replace('sub-', 'S')}</text>
            <text x={x + barW / 2} y={y - 3} textAnchor="middle" fontSize="8" fill="#ddd">{s.anomalyScore.toFixed(2)}</text>
          </g>
        );
      })}
      <text x={padL + plotW / 2} y={h - 2} textAnchor="middle" fontSize="9" fill="#777">Subject</text>
      <text x={10} y={padT + plotH / 2} textAnchor="middle" fontSize="9" fill="#777"
        transform={`rotate(-90, 10, ${padT + plotH / 2})`}>Anomaly Score</text>
    </svg>
  );
}

// ─── SVG Radar chart ──────────────────────────────────────────────────────────
function RadarChart({ subject }) {
  const axes = ['WMH','CMB','Lacunes','PVH','dPVS','Atrophy'];
  const vals = [
    subject.wmh / 3,
    subject.cmb / 3,
    subject.lacunes / 3,
    subject.wmh > 1 ? 0.7 : 0.2,
    Math.random() * 0.5 + 0.1,
    Math.random() * 0.4 + 0.1,
  ];
  const cx = 90, cy = 90, r = 70;
  const n = axes.length;
  const pts = vals.map((v, i) => {
    const a = (2 * Math.PI * i / n) - Math.PI / 2;
    return [cx + r * v * Math.cos(a), cy + r * v * Math.sin(a)];
  });
  const axPts = axes.map((_, i) => {
    const a = (2 * Math.PI * i / n) - Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const polyPoints = pts.map(p => p.join(',')).join(' ');

  return (
    <svg width="180" height="180" viewBox="0 0 180 180">
      {[0.25,0.5,0.75,1].map(ring => (
        <polygon key={ring} fill="none" stroke="#333" strokeWidth="0.5"
          points={axes.map((_, i) => {
            const a = (2 * Math.PI * i / n) - Math.PI / 2;
            return `${cx + r * ring * Math.cos(a)},${cy + r * ring * Math.sin(a)}`;
          }).join(' ')} />
      ))}
      {axPts.map(([x, y], i) => (
        <line key={i} x1={cx} y1={cy} x2={x} y2={y} stroke="#444" strokeWidth="0.5" />
      ))}
      <polygon points={polyPoints} fill="#1976d2" fillOpacity="0.35" stroke="#42a5f5" strokeWidth="1.5" />
      {axPts.map(([x, y], i) => {
        const dx = x - cx, dy = y - cy;
        const lx = cx + (r + 12) * Math.cos((2 * Math.PI * i / n) - Math.PI / 2);
        const ly = cy + (r + 12) * Math.sin((2 * Math.PI * i / n) - Math.PI / 2);
        return <text key={i} x={lx} y={ly} textAnchor="middle" fontSize="7.5" fill="#aaa" dominantBaseline="middle">{axes[i]}</text>;
      })}
    </svg>
  );
}

// ─── Tab panel helper ─────────────────────────────────────────────────────────
function TabPanel({ value, index, children }) {
  return value === index ? <Box mt={2}>{children}</Box> : null;
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════
function MRIAnomalyDetectionApp() {
  const [tab, setTab]                 = useState(0);
  const [selectedSubject, setSelectedSubject] = useState(SUBJECTS[0]);
  const [search, setSearch]           = useState('');
  const [modality, setModality]       = useState('FLAIR');
  const [viewPlane, setViewPlane]     = useState('Axial');
  const [slice, setSlice]             = useState(50);
  const [brightness, setBrightness]   = useState(50);
  const [contrast, setContrast]       = useState(50);
  const [activeOverlays, setActiveOverlays] = useState(['Lesion Map']);
  const [imageWeights, setImageWeights] = useState({ T1w: 60, T2w: 40, FLAIR: 80, DWI: 30 });
  const [mapWeights, setMapWeights]   = useState({ Normal: 50, Lesion: 75, Lacune: 60 });
  const [cadaScores, setCadaScores]   = useState({});
  const [snack, setSnack]             = useState('');
  const [reportGenerated, setReportGenerated] = useState(false);
  const [autoDetect, setAutoDetect]   = useState(true);

  const filteredSubjects = SUBJECTS.filter(s =>
    s.id.toLowerCase().includes(search.toLowerCase()) ||
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.status.toLowerCase().includes(search.toLowerCase())
  );

  const handleOverlayToggle = useCallback((overlay) => {
    setActiveOverlays(prev =>
      prev.includes(overlay) ? prev.filter(o => o !== overlay) : [...prev, overlay]
    );
  }, []);

  const handleCadaScore = (itemId, grade) => {
    setCadaScores(prev => ({ ...prev, [itemId]: grade }));
  };

  const handleSaveRating = () => {
    const missing = cadamritItems.filter(i => cadaScores[i.id] === undefined);
    if (missing.length > 0) {
      setSnack(`Please rate: ${missing.map(m => m.id.toUpperCase()).join(', ')}`);
      return;
    }
    setSnack(`Ratings saved for ${selectedSubject.id}!`);
  };

  const handleGenerateReport = () => {
    setReportGenerated(true);
    setSnack('Report generated successfully!');
  };

  // ── Dashboard ────────────────────────────────────────────────────────────────
  const DashboardTab = () => {
    const critical = SUBJECTS.filter(s => s.status === 'Critical').length;
    const flagged  = SUBJECTS.filter(s => s.status === 'Flagged').length;
    const normal   = SUBJECTS.filter(s => s.status === 'Normal').length;
    const monitor  = SUBJECTS.filter(s => s.status === 'Monitor').length;
    const avgScore = (SUBJECTS.reduce((a, s) => a + s.anomalyScore, 0) / SUBJECTS.length).toFixed(2);

    const StatCard = ({ label, value, color, sub }) => (
      <Card sx={{ background: '#1a1a2e', border: `1px solid ${color}`, minWidth: 130, flex: 1 }}>
        <CardContent sx={{ textAlign: 'center', py: 1.5 }}>
          <Typography variant="h4" sx={{ color, fontWeight: 700 }}>{value}</Typography>
          <Typography variant="caption" sx={{ color: '#aaa' }}>{label}</Typography>
          {sub && <Typography variant="caption" display="block" sx={{ color: '#666', fontSize: 10 }}>{sub}</Typography>}
        </CardContent>
      </Card>
    );

    return (
      <Box>
        <Typography variant="h6" sx={{ mb: 2, color: '#90caf9' }}>Dataset Overview — BIDS Cohort</Typography>
        <Box display="flex" gap={2} mb={3} flexWrap="wrap">
          <StatCard label="Total Subjects" value={SUBJECTS.length} color="#90caf9" sub="BIDS compliant" />
          <StatCard label="Critical" value={critical} color="#d32f2f" sub="Immediate review" />
          <StatCard label="Flagged" value={flagged}  color="#f57c00" sub="Follow-up needed" />
          <StatCard label="Monitoring" value={monitor} color="#1976d2" sub="Periodic review" />
          <StatCard label="Normal" value={normal}    color="#388e3c" sub="No anomalies" />
          <StatCard label="Avg Score" value={avgScore} color="#ce93d8" sub="Anomaly index" />
        </Box>

        <Paper sx={{ p: 2, background: '#0d1117', border: '1px solid #30363d', mb: 3 }}>
          <Typography variant="subtitle2" sx={{ color: '#aaa', mb: 1 }}>Anomaly Score by Subject</Typography>
          <AnomalyBarChart subjects={SUBJECTS} />
        </Paper>

        <Box display="flex" gap={2} flexWrap="wrap">
          <Paper sx={{ p: 2, background: '#0d1117', border: '1px solid #30363d', flex: 1, minWidth: 260 }}>
            <Typography variant="subtitle2" sx={{ color: '#aaa', mb: 1 }}>Recently Reviewed</Typography>
            {SUBJECTS.slice(0, 3).map(s => (
              <Box key={s.id} display="flex" justifyContent="space-between" alignItems="center" py={0.5}
                sx={{ borderBottom: '1px solid #1e1e2e', cursor: 'pointer', '&:hover': { background: '#161b22' } }}
                onClick={() => { setSelectedSubject(s); setTab(2); }}>
                <Typography variant="body2" sx={{ color: '#ccc' }}>{s.id} · {s.name}</Typography>
                <Chip label={s.status} size="small"
                  sx={{ background: SCORE_COLORS[s.status], color: '#fff', fontSize: 10, height: 20 }} />
              </Box>
            ))}
          </Paper>

          <Paper sx={{ p: 2, background: '#0d1117', border: '1px solid #30363d', flex: 1, minWidth: 260 }}>
            <Typography variant="subtitle2" sx={{ color: '#aaa', mb: 1 }}>Anomaly Distribution</Typography>
            {[['WMH Grade 3', 2], ['CMB ≥ 2', 2], ['Lacunes', 3], ['Infarcts', 1]].map(([label, count]) => (
              <Box key={label} mb={1}>
                <Box display="flex" justifyContent="space-between">
                  <Typography variant="caption" sx={{ color: '#ccc' }}>{label}</Typography>
                  <Typography variant="caption" sx={{ color: '#888' }}>{count}/{SUBJECTS.length}</Typography>
                </Box>
                <LinearProgress variant="determinate" value={count / SUBJECTS.length * 100}
                  sx={{ height: 6, borderRadius: 3, background: '#2a2a3e',
                    '& .MuiLinearProgress-bar': { background: '#1976d2' } }} />
              </Box>
            ))}
          </Paper>
        </Box>
      </Box>
    );
  };

  // ── Patient Browser ───────────────────────────────────────────────────────────
  const PatientBrowserTab = () => (
    <Box>
      <Box display="flex" alignItems="center" gap={2} mb={2}>
        <TextField size="small" placeholder="Search subject, status…" value={search}
          onChange={e => setSearch(e.target.value)}
          sx={{ input: { color: '#ccc' }, '& .MuiOutlinedInput-root': { borderColor: '#444' }, width: 280 }} />
        <Typography variant="caption" sx={{ color: '#666' }}>{filteredSubjects.length} of {SUBJECTS.length} subjects</Typography>
        <FormControlLabel
          control={<Switch checked={autoDetect} onChange={e => setAutoDetect(e.target.checked)} size="small" />}
          label={<Typography variant="caption" sx={{ color: '#aaa' }}>Auto-detect on load</Typography>} />
      </Box>

      <TableContainer component={Paper} sx={{ background: '#0d1117', border: '1px solid #30363d' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ '& th': { background: '#161b22', color: '#8b949e', fontSize: 12, fontWeight: 600 } }}>
              {['Subject ID','Name','Age','Sex','Sessions','WMH','CMB','Lacunes','Anomaly Score','Status','Action'].map(h => (
                <TableCell key={h}>{h}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredSubjects.map(s => (
              <TableRow key={s.id}
                sx={{ cursor: 'pointer', background: selectedSubject.id === s.id ? '#161b2e' : 'transparent',
                  '&:hover': { background: '#161b22' } }}
                onClick={() => setSelectedSubject(s)}>
                <TableCell sx={{ color: '#58a6ff', fontSize: 12 }}>{s.id}</TableCell>
                <TableCell sx={{ color: '#ccc', fontSize: 12 }}>{s.name}</TableCell>
                <TableCell sx={{ color: '#ccc', fontSize: 12 }}>{s.age}</TableCell>
                <TableCell sx={{ color: '#ccc', fontSize: 12 }}>{s.sex}</TableCell>
                <TableCell sx={{ color: '#ccc', fontSize: 12 }}>{s.sessions}</TableCell>
                <TableCell sx={{ color: s.wmh >= 3 ? '#d32f2f' : '#ccc', fontSize: 12 }}>{s.wmh}</TableCell>
                <TableCell sx={{ color: s.cmb >= 2 ? '#f57c00' : '#ccc', fontSize: 12 }}>{s.cmb}</TableCell>
                <TableCell sx={{ color: s.lacunes >= 2 ? '#f57c00' : '#ccc', fontSize: 12 }}>{s.lacunes}</TableCell>
                <TableCell>
                  <Box display="flex" alignItems="center" gap={1}>
                    <LinearProgress variant="determinate" value={s.anomalyScore * 100}
                      sx={{ width: 60, height: 6, borderRadius: 3,
                        '& .MuiLinearProgress-bar': { background: SCORE_COLORS[s.status] } }} />
                    <Typography variant="caption" sx={{ color: '#ccc' }}>{s.anomalyScore.toFixed(2)}</Typography>
                  </Box>
                </TableCell>
                <TableCell>
                  <Chip label={s.status} size="small"
                    sx={{ background: SCORE_COLORS[s.status], color: '#fff', fontSize: 10, height: 20 }} />
                </TableCell>
                <TableCell>
                  <Button size="small" variant="outlined" sx={{ fontSize: 10, py: 0, color: '#58a6ff', borderColor: '#30363d' }}
                    onClick={e => { e.stopPropagation(); setSelectedSubject(s); setTab(2); }}>
                    View MRI
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );

  // ── MRI Viewer ────────────────────────────────────────────────────────────────
  const MRIViewerTab = () => (
    <Box>
      <Box display="flex" gap={1} mb={1.5} alignItems="center" flexWrap="wrap">
        <Typography variant="body2" sx={{ color: '#aaa', mr: 1 }}>Subject:</Typography>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <Select value={selectedSubject.id} onChange={e => setSelectedSubject(SUBJECTS.find(s => s.id === e.target.value))}
            sx={{ color: '#ccc', fontSize: 13, '& .MuiOutlinedInput-notchedOutline': { borderColor: '#444' } }}>
            {SUBJECTS.map(s => <MenuItem key={s.id} value={s.id} sx={{ fontSize: 13 }}>{s.id} — {s.name}</MenuItem>)}
          </Select>
        </FormControl>

        <Typography variant="body2" sx={{ color: '#aaa', ml: 1 }}>Modality:</Typography>
        {MODALITIES.map(m => (
          <Button key={m} size="small" variant={modality === m ? 'contained' : 'outlined'}
            sx={{ minWidth: 50, py: 0.3, fontSize: 11, borderColor: '#444', color: modality === m ? '#fff' : '#aaa' }}
            onClick={() => setModality(m)}>{m}</Button>
        ))}

        <Typography variant="body2" sx={{ color: '#aaa', ml: 1 }}>View:</Typography>
        {VIEWS.map(v => (
          <Button key={v} size="small" variant={viewPlane === v ? 'contained' : 'outlined'}
            sx={{ minWidth: 70, py: 0.3, fontSize: 11, borderColor: '#444', color: viewPlane === v ? '#fff' : '#aaa' }}
            onClick={() => setViewPlane(v)}>{v}</Button>
        ))}
      </Box>

      <Box display="flex" gap={2}>
        {/* Viewer */}
        <Box flex={1} sx={{ background: '#000', border: '1px solid #30363d', borderRadius: 1, overflow: 'hidden' }}>
          <Box sx={{ height: 340 }}>
            <BrainSlice view={viewPlane} modality={modality} slice={slice}
              brightness={brightness} contrast={contrast} overlays={activeOverlays} activeOverlay={activeOverlays.length > 0} />
          </Box>
          <Box px={2} py={1} sx={{ borderTop: '1px solid #1e1e2e' }}>
            <Typography variant="caption" sx={{ color: '#666' }}>Slice</Typography>
            <Slider value={slice} onChange={(_, v) => setSlice(v)} min={1} max={100}
              sx={{ color: '#1976d2', py: 0.5 }} />
          </Box>
        </Box>

        {/* Controls panel */}
        <Box width={220} sx={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: 1, p: 1.5 }}>
          <Typography variant="caption" sx={{ color: '#8b949e', display: 'block', mb: 1 }}>DISPLAY</Typography>

          <Typography variant="caption" sx={{ color: '#aaa' }}>Brightness</Typography>
          <Slider value={brightness} onChange={(_, v) => setBrightness(v)} min={0} max={100}
            sx={{ color: '#ce93d8', py: 0.5, mb: 0.5 }} />

          <Typography variant="caption" sx={{ color: '#aaa' }}>Contrast</Typography>
          <Slider value={contrast} onChange={(_, v) => setContrast(v)} min={0} max={100}
            sx={{ color: '#80deea', py: 0.5, mb: 1.5 }} />

          <Divider sx={{ borderColor: '#30363d', mb: 1.5 }} />
          <Typography variant="caption" sx={{ color: '#8b949e', display: 'block', mb: 1 }}>OVERLAYS</Typography>
          {OVERLAYS.map(o => (
            <FormControlLabel key={o}
              control={<Switch checked={activeOverlays.includes(o)} onChange={() => handleOverlayToggle(o)} size="small" />}
              label={<Typography variant="caption" sx={{ color: '#ccc' }}>{o}</Typography>}
              sx={{ display: 'flex', ml: 0, mb: 0.3 }} />
          ))}

          <Divider sx={{ borderColor: '#30363d', my: 1.5 }} />
          <Typography variant="caption" sx={{ color: '#8b949e', display: 'block', mb: 0.5 }}>IMAGE WEIGHTS</Typography>
          {Object.keys(imageWeights).map(k => (
            <Box key={k}>
              <Typography variant="caption" sx={{ color: '#aaa' }}>{k}</Typography>
              <Slider value={imageWeights[k]} min={0} max={100}
                onChange={(_, v) => setImageWeights(prev => ({ ...prev, [k]: v }))}
                sx={{ color: '#42a5f5', py: 0.3 }} size="small" />
            </Box>
          ))}
        </Box>
      </Box>

      {/* Subject info bar */}
      <Box mt={1.5} p={1.5} sx={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: 1 }}
        display="flex" gap={3} flexWrap="wrap">
        {[
          ['Subject', selectedSubject.id], ['Name', selectedSubject.name],
          ['Age', selectedSubject.age], ['Sex', selectedSubject.sex],
          ['Sessions', selectedSubject.sessions], ['Anomaly Score', selectedSubject.anomalyScore.toFixed(2)],
        ].map(([k, v]) => (
          <Box key={k}>
            <Typography variant="caption" sx={{ color: '#666', display: 'block' }}>{k}</Typography>
            <Typography variant="body2" sx={{ color: '#ccc' }}>{v}</Typography>
          </Box>
        ))}
        <Box>
          <Typography variant="caption" sx={{ color: '#666', display: 'block' }}>Status</Typography>
          <Chip label={selectedSubject.status} size="small"
            sx={{ background: SCORE_COLORS[selectedSubject.status], color: '#fff', fontSize: 10, height: 20 }} />
        </Box>
      </Box>
    </Box>
  );

  // ── Analysis / CADA-MRIT Rater ────────────────────────────────────────────────
  const AnalysisTab = () => (
    <Box display="flex" gap={2}>
      <Box flex={1}>
        <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
          <Typography variant="h6" sx={{ color: '#90caf9' }}>
            CADA-MRIT Rating — {selectedSubject.id}
          </Typography>
          <Chip label={selectedSubject.status} size="small"
            sx={{ background: SCORE_COLORS[selectedSubject.status], color: '#fff' }} />
        </Box>

        <Alert severity="info" sx={{ mb: 2, background: '#0d2137', color: '#90caf9', fontSize: 12 }}>
          Rate each biomarker on a 0–3 scale. Scores are auto-saved per subject.
          {autoDetect && ' AI pre-fill active — review and confirm.'}
        </Alert>

        <TableContainer component={Paper} sx={{ background: '#0d1117', border: '1px solid #30363d' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { background: '#161b22', color: '#8b949e', fontSize: 12 } }}>
                <TableCell>Biomarker</TableCell>
                <TableCell>AI Suggestion</TableCell>
                <TableCell>Your Rating</TableCell>
                <TableCell>Confidence</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {cadamritItems.map(item => {
                const aiSuggestion = Math.min(3, Math.round(selectedSubject.anomalyScore * 3 * (0.6 + Math.random() * 0.5)));
                const userScore = cadaScores[item.id];
                const conf = 60 + Math.round(Math.random() * 35);
                return (
                  <TableRow key={item.id} sx={{ '&:hover': { background: '#161b22' } }}>
                    <TableCell sx={{ color: '#ccc', fontSize: 12, maxWidth: 220 }}>{item.label}</TableCell>
                    <TableCell>
                      {autoDetect && (
                        <Chip label={`Grade ${aiSuggestion}`} size="small"
                          sx={{ background: '#1e3a5f', color: '#90caf9', fontSize: 10, height: 20 }} />
                      )}
                    </TableCell>
                    <TableCell>
                      <Box display="flex" gap={0.5}>
                        {item.grades.map(g => (
                          <Button key={g} size="small" variant={userScore === g ? 'contained' : 'outlined'}
                            sx={{ minWidth: 32, py: 0.2, fontSize: 11,
                              borderColor: '#444', color: userScore === g ? '#fff' : '#888',
                              background: userScore === g ? '#1976d2' : 'transparent' }}
                            onClick={() => handleCadaScore(item.id, g)}>{g}</Button>
                        ))}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ minWidth: 100 }}>
                      {autoDetect && (
                        <Box display="flex" alignItems="center" gap={1}>
                          <LinearProgress variant="determinate" value={conf}
                            sx={{ width: 60, height: 4, borderRadius: 2,
                              '& .MuiLinearProgress-bar': { background: conf > 80 ? '#388e3c' : '#f57c00' } }} />
                          <Typography variant="caption" sx={{ color: '#888' }}>{conf}%</Typography>
                        </Box>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        <Box display="flex" gap={1} mt={2}>
          <Button variant="contained" onClick={handleSaveRating} sx={{ background: '#1976d2' }}>
            Save Rating
          </Button>
          <Button variant="outlined" sx={{ borderColor: '#444', color: '#aaa' }}
            onClick={() => setCadaScores({})}>
            Clear
          </Button>
          <Button variant="outlined" sx={{ borderColor: '#444', color: '#aaa' }}
            onClick={() => { const ai = {}; cadamritItems.forEach(i => { ai[i.id] = String(Math.min(3, Math.round(selectedSubject.anomalyScore * 3 * (0.6 + Math.random() * 0.5)))); }); setCadaScores(ai); }}>
            Accept AI Suggestions
          </Button>
        </Box>
      </Box>

      {/* Radar */}
      <Box width={220} sx={{ background: '#0d1117', border: '1px solid #30363d', borderRadius: 1, p: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Typography variant="caption" sx={{ color: '#8b949e', mb: 1 }}>Anomaly Profile</Typography>
        <RadarChart subject={selectedSubject} />
        <Divider sx={{ borderColor: '#30363d', width: '100%', my: 1 }} />
        <Typography variant="caption" sx={{ color: '#aaa', display: 'block', mb: 0.5 }}>Overall Anomaly Index</Typography>
        <Typography variant="h5" sx={{ color: SCORE_COLORS[selectedSubject.status], fontWeight: 700 }}>
          {(selectedSubject.anomalyScore * 100).toFixed(0)}
          <Typography component="span" variant="caption" sx={{ color: '#666' }}> / 100</Typography>
        </Typography>
        <LinearProgress variant="determinate" value={selectedSubject.anomalyScore * 100}
          sx={{ width: '100%', mt: 1, height: 8, borderRadius: 4,
            '& .MuiLinearProgress-bar': { background: SCORE_COLORS[selectedSubject.status] } }} />

        <Divider sx={{ borderColor: '#30363d', width: '100%', my: 1.5 }} />
        <Typography variant="caption" sx={{ color: '#8b949e', display: 'block', mb: 0.5 }}>Map Weights</Typography>
        {Object.keys(mapWeights).map(k => (
          <Box key={k} width="100%">
            <Typography variant="caption" sx={{ color: '#aaa' }}>{k}</Typography>
            <Slider value={mapWeights[k]} min={0} max={100} size="small"
              onChange={(_, v) => setMapWeights(prev => ({ ...prev, [k]: v }))}
              sx={{ color: '#ce93d8', py: 0.3 }} />
          </Box>
        ))}
      </Box>
    </Box>
  );

  // ── Reports Tab ───────────────────────────────────────────────────────────────
  const ReportsTab = () => (
    <Box>
      <Typography variant="h6" sx={{ color: '#90caf9', mb: 2 }}>Clinical Report Generator</Typography>

      <Box display="flex" gap={2} flexWrap="wrap">
        <Paper sx={{ p: 2, background: '#0d1117', border: '1px solid #30363d', flex: 1, minWidth: 300 }}>
          <Typography variant="subtitle2" sx={{ color: '#aaa', mb: 2 }}>Report Configuration</Typography>

          {[['Subject', selectedSubject.id + ' — ' + selectedSubject.name],
            ['Session', 'ses-01'],
            ['Modality', modality],
            ['Rater', 'Bulli Swami R. Goluguri'],
            ['Date', new Date().toLocaleDateString()],
          ].map(([k, v]) => (
            <Box key={k} display="flex" justifyContent="space-between" py={0.5}
              sx={{ borderBottom: '1px solid #1e1e2e' }}>
              <Typography variant="caption" sx={{ color: '#666' }}>{k}</Typography>
              <Typography variant="caption" sx={{ color: '#ccc' }}>{v}</Typography>
            </Box>
          ))}

          <Box mt={2}>
            <Typography variant="caption" sx={{ color: '#666', display: 'block', mb: 0.5 }}>Include sections:</Typography>
            {['CADA-MRIT Scores', 'Anomaly Maps', 'Statistical Summary', 'AI Confidence Report', 'BIDS Metadata'].map(s => (
              <FormControlLabel key={s}
                control={<Switch defaultChecked size="small" />}
                label={<Typography variant="caption" sx={{ color: '#ccc' }}>{s}</Typography>}
                sx={{ display: 'flex', ml: 0 }} />
            ))}
          </Box>

          <Button fullWidth variant="contained" sx={{ mt: 2, background: '#1976d2' }}
            onClick={handleGenerateReport}>
            Generate PDF Report
          </Button>
          {reportGenerated && (
            <Button fullWidth variant="outlined" sx={{ mt: 1, borderColor: '#444', color: '#aaa' }}>
              Download Report
            </Button>
          )}
        </Paper>

        <Paper sx={{ p: 2, background: '#0d1117', border: '1px solid #30363d', flex: 2, minWidth: 340 }}>
          <Typography variant="subtitle2" sx={{ color: '#aaa', mb: 2 }}>
            Report Preview — {selectedSubject.id}
          </Typography>

          {reportGenerated ? (
            <Box sx={{ fontFamily: 'monospace', fontSize: 11, color: '#ccc', lineHeight: 1.8 }}>
              <Typography variant="body2" sx={{ color: '#90caf9', fontWeight: 700, mb: 1 }}>
                TRENDS Center for Translational Research in Neuroimaging
              </Typography>
              <Typography variant="caption" display="block" sx={{ color: '#666' }}>
                MRI Anomaly Detection Report · Generated {new Date().toLocaleString()}
              </Typography>
              <Divider sx={{ borderColor: '#30363d', my: 1 }} />
              {[
                ['Patient', `${selectedSubject.name} (${selectedSubject.id})`],
                ['Age / Sex', `${selectedSubject.age} / ${selectedSubject.sex}`],
                ['Status', selectedSubject.status],
                ['Anomaly Index', `${(selectedSubject.anomalyScore * 100).toFixed(1)} / 100`],
                ['WMH Grade', selectedSubject.wmh + '/3'],
                ['CMB Count', selectedSubject.cmb],
                ['Lacunes', selectedSubject.lacunes],
                ['Modality', modality],
                ['Rater', 'Bulli Swami R. Goluguri'],
              ].map(([k, v]) => (
                <Box key={k} display="flex" gap={2}>
                  <Typography variant="caption" sx={{ color: '#666', width: 120 }}>{k}:</Typography>
                  <Typography variant="caption" sx={{ color: '#ccc' }}>{v}</Typography>
                </Box>
              ))}
              <Divider sx={{ borderColor: '#30363d', my: 1 }} />
              <Typography variant="caption" sx={{ color: '#888' }}>
                CADA-MRIT Scores: {cadamritItems.map(i => `${i.id.toUpperCase()}=${cadaScores[i.id] ?? 'NR'}`).join(' | ')}
              </Typography>
              <Divider sx={{ borderColor: '#30363d', my: 1 }} />
              <Typography variant="caption" display="block" sx={{ color: '#888', fontStyle: 'italic' }}>
                This report was generated by the BrainForge MRI Anomaly Detection system.
                AI-assisted analysis — requires clinical review before use in diagnosis.
              </Typography>
            </Box>
          ) : (
            <Box display="flex" alignItems="center" justifyContent="center" height={200}>
              <Typography variant="body2" sx={{ color: '#444' }}>
                Configure settings and click "Generate PDF Report"
              </Typography>
            </Box>
          )}
        </Paper>
      </Box>
    </Box>
  );

  // ── RENDER ─────────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ minHeight: '100vh', background: '#010409', color: '#ccc', p: 2 }}>
      {/* Header */}
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}
        sx={{ borderBottom: '1px solid #21262d', pb: 1.5 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#f0f6fc', letterSpacing: 0.5 }}>
            BrainForge
            <Typography component="span" variant="caption"
              sx={{ ml: 1, background: '#1f3a5f', color: '#58a6ff', px: 1, py: 0.3, borderRadius: 1, fontSize: 10 }}>
              v2.0
            </Typography>
          </Typography>
          <Typography variant="caption" sx={{ color: '#8b949e' }}>
            MRI Anomaly Detection — TReNDS Center · Georgia State University
          </Typography>
        </Box>
        <Box display="flex" gap={1} alignItems="center">
          <Chip label="BIDS Connected" size="small"
            sx={{ background: '#1a3a1a', color: '#4caf50', fontSize: 10, height: 22 }} />
          <Chip label="NDA Sync Active" size="small"
            sx={{ background: '#1a2a3a', color: '#90caf9', fontSize: 10, height: 22 }} />
          <Chip label={`${SUBJECTS.length} Subjects`} size="small"
            sx={{ background: '#2a2a1a', color: '#ffca28', fontSize: 10, height: 22 }} />
          <Button size="small" variant="outlined"
            sx={{ fontSize: 11, py: 0.3, borderColor: '#d32f2f', color: '#d32f2f' }}>
            QUIT
          </Button>
        </Box>
      </Box>

      {/* Tabs */}
      <Tabs value={tab} onChange={(_, v) => setTab(v)}
        sx={{ mb: 1, borderBottom: '1px solid #21262d',
          '& .MuiTab-root': { color: '#8b949e', fontSize: 12, minHeight: 36, py: 0.5 },
          '& .Mui-selected': { color: '#58a6ff' },
          '& .MuiTabs-indicator': { background: '#58a6ff' } }}>
        <Tab label="Dashboard" />
        <Tab label="Patient Browser" />
        <Tab label="MRI Viewer" />
        <Tab label="Analysis / Rating" />
        <Tab label="Reports" />
      </Tabs>

      <TabPanel value={tab} index={0}><DashboardTab /></TabPanel>
      <TabPanel value={tab} index={1}><PatientBrowserTab /></TabPanel>
      <TabPanel value={tab} index={2}><MRIViewerTab /></TabPanel>
      <TabPanel value={tab} index={3}><AnalysisTab /></TabPanel>
      <TabPanel value={tab} index={4}><ReportsTab /></TabPanel>

      <Snackbar open={!!snack} autoHideDuration={3000} onClose={() => setSnack('')}
        message={snack} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }} />
    </Box>
  );
}

export default MRIAnomalyDetectionApp;
